
// -------------------------------------------------------------
// Convert AudioBuffer -> WAV URL (Tone.js needs it on mobile)
// -------------------------------------------------------------
function audioBufferToWavUrl(buffer) {
    const numChannels = buffer.numberOfChannels;
    const length = buffer.length * numChannels * 2 + 44;
    const bufferArray = new ArrayBuffer(length);
    const view = new DataView(bufferArray);

    function writeString(view, offset, string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

    let offset = 0;
    writeString(view, offset, "RIFF"); offset += 4;
    view.setUint32(offset, 36 + buffer.length * numChannels * 2, true); offset += 4;
    writeString(view, offset, "WAVE"); offset += 4;

    writeString(view, offset, "fmt "); offset += 4;
    view.setUint32(offset, 16, true); offset += 4;
    view.setUint16(offset, 1, true); offset += 2;
    view.setUint16(offset, numChannels, true); offset += 2;
    view.setUint32(offset, buffer.sampleRate, true); offset += 4;
    view.setUint32(offset, buffer.sampleRate * numChannels * 2, true); offset += 4;
    view.setUint16(offset, numChannels * 2, true); offset += 2;
    view.setUint16(offset, 16, true); offset += 2;

    writeString(view, offset, "data"); offset += 4;
    view.setUint32(offset, buffer.length * numChannels * 2, true); offset += 4;

    let pos = 0;
    for (let i = 0; i < buffer.length; i++) {
        for (let c = 0; c < numChannels; c++) {
            let sample = buffer.getChannelData(c)[i];
            sample = Math.max(-1, Math.min(1, sample));
            view.setInt16(offset + pos, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
            pos += 2;
        }
    }

    const blob = new Blob([view], { type: "audio/wav" });
    return URL.createObjectURL(blob);
}

// -------------------------------------------------------------
// Wavesurfer
// -------------------------------------------------------------
let wavesurfer = WaveSurfer.create({
    container: "#waveform",
    waveColor: "#4f8ef7",
    progressColor: "#1d4ed8",
    responsive: true,
    height: 140
});

let player = null;
let decodedBuffer = null;

const fileInput = document.getElementById("fileInput");
const fileButton = document.getElementById("fileButton");
const fileName = document.getElementById("fileName");

const playBtn = document.getElementById("playBtn");
const pauseBtn = document.getElementById("pauseBtn");
const stopBtn = document.getElementById("stopBtn");

const speedSlider = document.getElementById("speedSlider");
const pitchSlider = document.getElementById("pitchSlider");
const speedLabel = document.getElementById("speedLabel");
const pitchLabel = document.getElementById("pitchLabel");

fileButton.onclick = () => fileInput.click();
fileInput.onchange = e => loadAndDecode(e.target.files[0]);

async function loadAndDecode(file) {
    fileName.textContent = file.name;

    const arrayBuffer = await file.arrayBuffer();
    const ctx = Tone.getContext().rawContext;
    decodedBuffer = await ctx.decodeAudioData(arrayBuffer);

    wavesurfer.loadDecodedBuffer(decodedBuffer);

    setTimeout(() => {
        wavesurfer.drawer.updateSize();
        wavesurfer.drawBuffer();
    }, 50);

    const wavUrl = audioBufferToWavUrl(decodedBuffer);

    if (player) player.dispose();
    player = new Tone.GrainPlayer({
        url: wavUrl,
        grainSize: 0.08,
        overlap: 0.04,
    }).toDestination();

    playBtn.disabled = false;
    pauseBtn.disabled = false;
    stopBtn.disabled = false;
}

playBtn.onclick = async () => {
    await Tone.start();
    player.playbackRate = speedSlider.value;
    player.detune = pitchSlider.value * 100;
    player.start();
};

pauseBtn.onclick = () => player?.stop();
stopBtn.onclick = () => player?.stop();

speedSlider.oninput = () => {
    speedLabel.textContent = parseFloat(speedSlider.value).toFixed(2) + "×";
    if (player) player.playbackRate = speedSlider.value;
};

pitchSlider.oninput = () => {
    pitchLabel.textContent = pitchSlider.value;
    if (player) player.detune = pitchSlider.value * 100;
};

window.onresize = () => {
    wavesurfer.drawer.updateSize();
    wavesurfer.drawBuffer();
};
