// Shows what the worker sends: picture, sound and a few facts. Used by the control page and by the stream page.
export async function makeScreen(canvas, audio, onInfo) {
  const rgb = new Uint8Array(await (await fetch("palette.bin")).arrayBuffer()), colors = Uint32Array.from({ length: 64 }, (_, i) => (0xff000000 | rgb[i * 3 + 2] << 16 | rgb[i * 3 + 1] << 8 | rgb[i * 3]) >>> 0);
  const g = canvas.getContext("2d"), image = g.createImageData(256, 240), dots = new Uint32Array(image.data.buffer);
  const cut = new BiquadFilterNode(audio, { type: "highpass", frequency: 40 }), gain = new GainNode(audio, { gain: 1.8 }); cut.connect(gain).connect(audio.destination);
  let end = 0;
  return { gain, take(b) {
    const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), at = 4 + n + (4 - n % 4) % 4;
    for (let i = 0; i < 61440; i++) dots[i] = colors[b[at + i]];
    g.putImageData(image, 0, 0);
    const pcm = new Int16Array(b.slice(at + 61440).buffer);
    if (pcm.length && audio.state === "running") {
      const s = audio.createBuffer(1, pcm.length, 48000), d = s.getChannelData(0); for (let i = 0; i < pcm.length; i++) d[i] = pcm[i] / 32768;
      const src = new AudioBufferSourceNode(audio, { buffer: s }); src.connect(cut);
      const ahead = end - audio.currentTime; if (ahead < 0 || ahead > 0.2) end = audio.currentTime + 0.05;
      src.start(end); end += s.duration;
    }
    onInfo?.(info);
  } };
}
