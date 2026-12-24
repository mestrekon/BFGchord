"use strict";
importScripts("./song-analyzer.js?v=0.6U");
self.onmessage = async event => {
  try {
    const result = await SongAnalyzer.analyze(event.data.samples, event.data.sampleRate, progress => self.postMessage({ progress }));
    self.postMessage({ result });
  } catch { self.postMessage({ error: "analysis" }); }
};
