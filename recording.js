const api = window.snipd;
const label = document.getElementById('record-status');
const stop = document.getElementById('stop');
const play = document.getElementById('play');
let source;
let output;
let mic;
let mixer;
let recorder;
let pending = Promise.resolve();
let failed = false;

function stopStreams() {
  source?.getTracks().forEach(track => track.stop());
  output?.getTracks().forEach(track => track.stop());
  mic?.getTracks().forEach(track => track.stop());
  if (mixer) void mixer.close();
}

function fail(error) {
  if (failed) return;
  failed = true;
  stopStreams();
  stop.disabled = true;
  label.textContent = error.message;
  api.recordDone(false);
}

async function record() {
  const region = await api.recordConfig();
  source = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 30 } }, audio: region.systemAudio });
  const video = document.createElement('video');
  video.srcObject = source;
  video.muted = true;
  await video.play();
  const x = Math.floor(region.left * video.videoWidth);
  const y = Math.floor(region.top * video.videoHeight);
  const width = Math.max(2, Math.ceil(region.right * video.videoWidth) - x);
  const height = Math.max(2, Math.ceil(region.bottom * video.videoHeight) - y);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1920 / width, 1080 / height);
  canvas.width = Math.max(2, Math.round(width * scale));
  canvas.height = Math.max(2, Math.round(height * scale));
  const ctx = canvas.getContext('2d', { alpha: false });
  const frame = () => {
    if (failed || recorder?.state === 'inactive') return;
    ctx.drawImage(video, x, y, width, height, 0, 0, canvas.width, canvas.height);
    video.requestVideoFrameCallback(frame);
  };
  frame();
  output = canvas.captureStream(30);
  if (region.microphone) mic = await navigator.mediaDevices.getUserMedia({ audio: true });
  const audioTracks = [...source.getAudioTracks(), ...(mic?.getAudioTracks() ?? [])];
  if (audioTracks.length > 1) {
    mixer = new AudioContext();
    const mixed = mixer.createMediaStreamDestination();
    for (const track of audioTracks) mixer.createMediaStreamSource(new MediaStream([track])).connect(mixed);
    await mixer.resume();
    output.addTrack(mixed.stream.getAudioTracks()[0]);
  } else if (audioTracks.length === 1) {
    output.addTrack(audioTracks[0]);
  }
  recorder = new MediaRecorder(output, {
    mimeType: audioTracks.length ? 'video/webm;codecs=vp8,opus' : 'video/webm;codecs=vp8',
    videoBitsPerSecond: 4_000_000
  });
  recorder.addEventListener('dataavailable', event => {
    const chunk = event.data;
    if (chunk.size) pending = pending.then(async () => api.recordChunk(await chunk.arrayBuffer())).catch(fail);
  });
  recorder.addEventListener('error', event => fail(event.error));
  recorder.addEventListener('stop', async () => {
    stopStreams();
    await pending;
    if (failed) return;
    try {
      await api.recordDone(true);
      label.textContent = 'Recording saved';
      play.hidden = false;
    } catch (error) { fail(error); }
  });
  source.getVideoTracks()[0].addEventListener('ended', () => stop.click());
  recorder.start(1000);
  label.textContent = 'Recording region';
  stop.disabled = false;
}

stop.onclick = () => {
  stop.disabled = true;
  if (recorder?.state === 'recording') recorder.stop();
};
play.onclick = () => api.recordOpen().catch(error => { label.textContent = error.message; });
record().catch(fail);
