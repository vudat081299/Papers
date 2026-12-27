/* rubik-playground-worker.js — Web Worker của batch: chạy ở luồng riêng nên không đụng tới thí nghiệm thủ công và không treo giao diện.
   Nhận cấu hình { trials, shuffleSteps, maxSteps, seed, rules }; gửi { done } theo nhịp, cuối cùng { done, result }. Dừng giữa chừng: trang gọi terminate(). */
'use strict';
importScripts('rubik-playground-engine.js', 'rubik-playground-scoring.js', 'rubik-playground-decision.js', 'rubik-playground-experiment.js');
self.onmessage = function (e) {
  var cfg = e.data, all = self.RubikLab.batch.collector(cfg), told = Date.now();
  for (var i = 1; i <= cfg.trials; i++) {
    all.add(self.RubikLab.batch.runTrial(cfg, i));
    if (Date.now() - told > 80) { told = Date.now(); self.postMessage({ done: i }); }
  }
  self.postMessage({ done: cfg.trials, result: all.result() });
};
