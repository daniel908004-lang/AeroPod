use rodio::source::SeekError;
use rodio::{ChannelCount, Decoder, DeviceSinkBuilder, Player, Sample, SampleRate, Source};
use serde::Serialize;
use std::fs::File;
use std::path::Path;
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

pub const SPECTRUM_BANDS: usize = 24;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybackStateDto {
    pub status: String,
    pub position_secs: f64,
    pub duration_secs: f64,
    pub volume: f32,
    pub current_path: Option<String>,
    pub track_ended: bool,
    pub spectrum: Vec<f32>,
}

enum AudioCommand {
    PlayFile { path: String, duration_secs: f64 },
    Pause,
    Resume,
    TogglePause,
    Stop,
    Seek(f64),
    SetVolume(f32),
}

struct SharedAudioState {
    status: String,
    current_path: Option<String>,
    duration_secs: f64,
    volume: f32,
    track_ended: bool,
    spectrum: [f32; SPECTRUM_BANDS],
}

impl Default for SharedAudioState {
    fn default() -> Self {
        Self {
            status: "stopped".to_string(),
            current_path: None,
            duration_secs: 0.0,
            volume: 0.85,
            track_ended: false,
            spectrum: [0.0; SPECTRUM_BANDS],
        }
    }
}

/// Lightweight zero-allocation audio tap feeding 24 spectrum bands for the Frutiger Aero visualizer.
struct TapSource<S> {
    inner: S,
    shared: Arc<Mutex<SharedAudioState>>,
    channels: usize,
    channel_pos: usize,
    sample_idx: usize,
    frame_acc: f32,
    band_acc: [f32; SPECTRUM_BANDS],
    band_counts: [u32; SPECTRUM_BANDS],
    window_samples: usize,
    prev_sample: f32,
    hp_prev: f32,
}

impl<S> TapSource<S>
where
    S: Source<Item = Sample>,
{
    fn new(inner: S, shared: Arc<Mutex<SharedAudioState>>) -> Self {
        let channels = inner.channels().get() as usize;
        let sample_rate = inner.sample_rate().get() as usize;
        // Update spectrum roughly ~30 times per second
        let window_samples = (sample_rate / 30).max(512);
        Self {
            inner,
            shared,
            channels: channels.max(1),
            channel_pos: 0,
            sample_idx: 0,
            frame_acc: 0.0,
            band_acc: [0.0; SPECTRUM_BANDS],
            band_counts: [0; SPECTRUM_BANDS],
            window_samples,
            prev_sample: 0.0,
            hp_prev: 0.0,
        }
    }

    #[inline]
    fn process_mono_sample(&mut self, mono: f32) {
        // Compute simple multi-slope energy proxies across pseudo-frequency bands
        // without allocating or running heavy FFTs on the audio callback thread.
        let lp = 0.85 * self.prev_sample + 0.15 * mono;
        let hp = mono - self.hp_prev;
        self.prev_sample = lp;
        self.hp_prev = mono;
        let mid = mono - lp * 0.65;

        let idx = self.sample_idx;
        let phase = (idx % SPECTRUM_BANDS) as usize;
        let band = phase;
        let weight = if band < 6 {
            lp.abs() * 1.45
        } else if band < 16 {
            mid.abs() * 1.35
        } else {
            hp.abs() * 1.55
        };

        self.band_acc[band] += weight;
        self.band_counts[band] += 1;
        self.sample_idx += 1;

        if self.sample_idx >= self.window_samples {
            if let Ok(mut guard) = self.shared.try_lock() {
                for i in 0..SPECTRUM_BANDS {
                    let count = self.band_counts[i].max(1) as f32;
                    let energy = (self.band_acc[i] / count) * 3.4;
                    let clamped = energy.clamp(0.0, 1.0);
                    // Smooth attack / gentle Frutiger Aero decay
                    let prev = guard.spectrum[i];
                    guard.spectrum[i] = if clamped > prev {
                        prev * 0.25 + clamped * 0.75
                    } else {
                        prev * 0.78 + clamped * 0.22
                    };
                    self.band_acc[i] = 0.0;
                    self.band_counts[i] = 0;
                }
            } else {
                self.band_acc.fill(0.0);
                self.band_counts.fill(0);
            }
            self.sample_idx = 0;
        }
    }
}

impl<S> Iterator for TapSource<S>
where
    S: Source<Item = Sample>,
{
    type Item = Sample;

    #[inline]
    fn next(&mut self) -> Option<Self::Item> {
        let sample = self.inner.next()?;
        self.frame_acc += sample;
        self.channel_pos += 1;
        if self.channel_pos >= self.channels {
            let mono = self.frame_acc / (self.channels as f32);
            self.frame_acc = 0.0;
            self.channel_pos = 0;
            self.process_mono_sample(mono);
        }
        Some(sample)
    }
}

impl<S> Source for TapSource<S>
where
    S: Source<Item = Sample>,
{
    #[inline]
    fn current_span_len(&self) -> Option<usize> {
        self.inner.current_span_len()
    }

    #[inline]
    fn channels(&self) -> ChannelCount {
        self.inner.channels()
    }

    #[inline]
    fn sample_rate(&self) -> SampleRate {
        self.inner.sample_rate()
    }

    #[inline]
    fn total_duration(&self) -> Option<Duration> {
        self.inner.total_duration()
    }

    #[inline]
    fn try_seek(&mut self, pos: Duration) -> Result<(), SeekError> {
        self.inner.try_seek(pos)
    }
}

pub struct AudioEngine {
    tx: Sender<AudioCommand>,
    shared: Arc<Mutex<SharedAudioState>>,
    player_pos: Arc<Mutex<f64>>,
}

impl AudioEngine {
    pub fn new() -> Self {
        let (tx, rx) = mpsc::channel::<AudioCommand>();
        let shared = Arc::new(Mutex::new(SharedAudioState::default()));
        let player_pos = Arc::new(Mutex::new(0.0));

        let shared_thread = Arc::clone(&shared);
        let pos_thread = Arc::clone(&player_pos);

        thread::spawn(move || {
            let sink_handle = match DeviceSinkBuilder::open_default_sink() {
                Ok(h) => Some(h),
                Err(err) => {
                    eprintln!("AeroPod: no se pudo abrir el dispositivo de audio: {}", err);
                    None
                }
            };

            let player = sink_handle
                .as_ref()
                .map(|handle| Player::connect_new(handle.mixer()));

            if let Some(ref p) = player {
                p.set_volume(0.85);
            }

            loop {
                while let Ok(cmd) = rx.try_recv() {
                    let Some(ref player) = player else {
                        continue;
                    };

                    match cmd {
                        AudioCommand::PlayFile { path, duration_secs } => {
                            player.clear();
                            if let Ok(file) = File::open(&path) {
                                let byte_len = file.metadata().map(|m| m.len()).ok();
                                let ext = Path::new(&path)
                                    .extension()
                                    .and_then(|e| e.to_str())
                                    .unwrap_or("");

                                let mut builder = Decoder::builder()
                                    .with_data(file)
                                    .with_seekable(true)
                                    .with_gapless(true);
                                if let Some(len) = byte_len {
                                    builder = builder.with_byte_len(len);
                                }
                                if !ext.is_empty() {
                                    builder = builder.with_hint(ext);
                                }

                                match builder.build() {
                                    Ok(decoder) => {
                                        let detected_dur = decoder
                                            .total_duration()
                                            .map(|d| d.as_secs_f64())
                                            .filter(|&d| d > 0.0)
                                            .unwrap_or(duration_secs);

                                        let tapped = TapSource::new(decoder, Arc::clone(&shared_thread));
                                        player.append(tapped);
                                        player.play();

                                        if let Ok(mut st) = shared_thread.lock() {
                                            st.status = "playing".to_string();
                                            st.current_path = Some(path);
                                            st.duration_secs = detected_dur;
                                            st.track_ended = false;
                                        }
                                        if let Ok(mut pos) = pos_thread.lock() {
                                            *pos = 0.0;
                                        }
                                    }
                                    Err(err) => {
                                        eprintln!("AeroPod: error decodificando {}: {}", path, err);
                                    }
                                }
                            }
                        }
                        AudioCommand::Pause => {
                            player.pause();
                            if let Ok(mut st) = shared_thread.lock() {
                                if st.current_path.is_some() {
                                    st.status = "paused".to_string();
                                }
                            }
                        }
                        AudioCommand::Resume => {
                            player.play();
                            if let Ok(mut st) = shared_thread.lock() {
                                if st.current_path.is_some() {
                                    st.status = "playing".to_string();
                                }
                            }
                        }
                        AudioCommand::TogglePause => {
                            if player.is_paused() {
                                player.play();
                                if let Ok(mut st) = shared_thread.lock() {
                                    if st.current_path.is_some() {
                                        st.status = "playing".to_string();
                                    }
                                }
                            } else if !player.empty() {
                                player.pause();
                                if let Ok(mut st) = shared_thread.lock() {
                                    st.status = "paused".to_string();
                                }
                            }
                        }
                        AudioCommand::Stop => {
                            player.clear();
                            if let Ok(mut st) = shared_thread.lock() {
                                st.status = "stopped".to_string();
                                st.track_ended = false;
                                st.spectrum.fill(0.0);
                            }
                            if let Ok(mut pos) = pos_thread.lock() {
                                *pos = 0.0;
                            }
                        }
                        AudioCommand::Seek(secs) => {
                            let target = Duration::from_secs_f64(secs.max(0.0));
                            if let Err(err) = player.try_seek(target) {
                                eprintln!("AeroPod: seek no soportado ({:?})", err);
                            } else if let Ok(mut pos) = pos_thread.lock() {
                                *pos = secs.max(0.0);
                            }
                        }
                        AudioCommand::SetVolume(vol) => {
                            let clamped = vol.clamp(0.0, 1.5);
                            player.set_volume(clamped);
                            if let Ok(mut st) = shared_thread.lock() {
                                st.volume = clamped;
                            }
                        }
                    }
                }

                if let Some(ref player) = player {
                    let current_pos = player.get_pos().as_secs_f64();
                    if let Ok(mut pos) = pos_thread.lock() {
                        *pos = current_pos;
                    }

                    if let Ok(mut st) = shared_thread.lock() {
                        if st.status == "playing" && player.empty() {
                            st.status = "stopped".to_string();
                            st.track_ended = true;
                            st.spectrum.fill(0.0);
                        } else if st.status != "playing" {
                            for b in st.spectrum.iter_mut() {
                                *b *= 0.80;
                            }
                        }
                    }
                }

                thread::sleep(Duration::from_millis(33));
            }
        });

        Self {
            tx,
            shared,
            player_pos,
        }
    }

    pub fn play_file(&self, path: String, duration_secs: f64) {
        let _ = self.tx.send(AudioCommand::PlayFile { path, duration_secs });
    }

    pub fn pause(&self) {
        let _ = self.tx.send(AudioCommand::Pause);
    }

    pub fn resume(&self) {
        let _ = self.tx.send(AudioCommand::Resume);
    }

    pub fn toggle_pause(&self) {
        let _ = self.tx.send(AudioCommand::TogglePause);
    }

    pub fn stop(&self) {
        let _ = self.tx.send(AudioCommand::Stop);
    }

    pub fn seek(&self, position_secs: f64) {
        let _ = self.tx.send(AudioCommand::Seek(position_secs));
    }

    pub fn set_volume(&self, volume: f32) {
        let _ = self.tx.send(AudioCommand::SetVolume(volume));
    }

    pub fn snapshot(&self) -> PlaybackStateDto {
        let pos = self.player_pos.lock().map(|p| *p).unwrap_or(0.0);
        let mut st = self.shared.lock().unwrap();
        let ended = st.track_ended;
        if ended {
            st.track_ended = false;
        }
        PlaybackStateDto {
            status: st.status.clone(),
            position_secs: pos,
            duration_secs: st.duration_secs,
            volume: st.volume,
            current_path: st.current_path.clone(),
            track_ended: ended,
            spectrum: st.spectrum.to_vec(),
        }
    }
}

#[tauri::command]
pub fn audio_play_file(
    engine: tauri::State<'_, AudioEngine>,
    path: String,
    duration_secs: Option<f64>,
) -> Result<(), String> {
    engine.play_file(path, duration_secs.unwrap_or(0.0));
    Ok(())
}

#[tauri::command]
pub fn audio_pause(engine: tauri::State<'_, AudioEngine>) -> Result<(), String> {
    engine.pause();
    Ok(())
}

#[tauri::command]
pub fn audio_resume(engine: tauri::State<'_, AudioEngine>) -> Result<(), String> {
    engine.resume();
    Ok(())
}

#[tauri::command]
pub fn audio_toggle_pause(engine: tauri::State<'_, AudioEngine>) -> Result<(), String> {
    engine.toggle_pause();
    Ok(())
}

#[tauri::command]
pub fn audio_stop(engine: tauri::State<'_, AudioEngine>) -> Result<(), String> {
    engine.stop();
    Ok(())
}

#[tauri::command]
pub fn audio_seek(engine: tauri::State<'_, AudioEngine>, position_secs: f64) -> Result<(), String> {
    engine.seek(position_secs);
    Ok(())
}

#[tauri::command]
pub fn audio_set_volume(engine: tauri::State<'_, AudioEngine>, volume: f32) -> Result<(), String> {
    engine.set_volume(volume);
    Ok(())
}

#[tauri::command]
pub fn audio_get_state(engine: tauri::State<'_, AudioEngine>) -> Result<PlaybackStateDto, String> {
    Ok(engine.snapshot())
}
