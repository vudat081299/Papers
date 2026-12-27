/* rubik-playground-worker.js — Web Worker của batch: chạy ở luồng riêng nên không đụng tới thí nghiệm thủ công và không treo giao diện.
   Nhận { cfg: { trials, shuffleSteps, maxSteps, seed, rules }, from, to }; trả { from, trials } gồm các lần thử from…to. Trang chia việc và cộng dồn theo đúng thứ tự. */
'use strict';
importScripts('rubik-playground-engine.js', 'rubik-playground-scoring.js', 'rubik-playground-decision.js', 'rubik-playground-experiment.js');
self.onmessage = function (e) {
  var out = [];
  for (var i = e.data.from; i <= e.data.to; i++) out.push(self.RubikLab.batch.runTrial(e.data.cfg, i));
  self.postMessage({ from: e.data.from, trials: out });
};
