/* Bilingual Flow: on-device Chrome translation engine. No external translation endpoint or API key. */
(function (scope) {
  "use strict";
  class OfflineTranslator {
    constructor() {
      this.instances = new Map();
      this.pending = new Map();
      this.cache = new Map();
      this.cacheLimit = 220;
      this.queue = [];
      this.running = false;
      this.epoch = 0;
    }
    supported() {
      return typeof scope.Translator !== "undefined" &&
        typeof scope.Translator.availability === "function" &&
        typeof scope.Translator.create === "function";
    }
    async availability(source, target) {
      if (!this.supported()) return "unsupported";
      try {
        return await scope.Translator.availability({sourceLanguage: source, targetLanguage: target});
      } catch (error) {
        return `error: ${error.message || String(error)}`;
      }
    }
    // Trigger prepare() from a user click when a language pack is not installed.
    prepare(source, target, onProgress) {
      const key = `${source}:${target}`;
      if (!this.supported()) return Promise.reject(new Error("Chrome chưa hỗ trợ Translator API trong ngữ cảnh này."));
      if (this.instances.has(key)) return Promise.resolve(this.instances.get(key));
      if (this.pending.has(key)) return this.pending.get(key);
      let promise;
      try {
        promise = scope.Translator.create({
          sourceLanguage: source,
          targetLanguage: target,
          monitor(monitor) {
            monitor.addEventListener("downloadprogress", (event) => {
              const amount = Number(event.loaded);
              const total = Number(event.total);
              const percent = Number.isFinite(total) && total > 1
                ? Math.round(amount / total * 100) : Math.round(amount * 100);
              onProgress?.(Math.max(0, Math.min(100, percent)));
            });
          }
        });
      } catch (error) { return Promise.reject(error); }
      const tracked = Promise.resolve(promise).then((instance) => {
        this.instances.set(key, instance);
        this.pending.delete(key);
        return instance;
      }, (error) => {
        this.pending.delete(key);
        throw error;
      });
      this.pending.set(key, tracked);
      return tracked;
    }
    prepareBoth(progress) {
      const a = this.prepare("en", "vi", (p) => progress?.("en", "vi", p));
      const b = this.prepare("vi", "en", (p) => progress?.("vi", "en", p));
      return Promise.allSettled([a, b]);
    }
    // Priority order: urgent Enter > live compose > reverse > page translation.
    // New keystrokes supersede queued (not-yet-running) compose translations.
    translate(sourceText, source, target, {priority = 10, replaceKey = ""} = {}) {
      const text = String(sourceText ?? "");
      if (!text.trim() || source === target) return Promise.resolve(text);
      const cacheKey = `${source}:${target}\0${text}`;
      if (this.cache.has(cacheKey)) return Promise.resolve(this.cache.get(cacheKey));
      return new Promise((resolve, reject) => {
        if (replaceKey) {
          for (let i = this.queue.length - 1; i >= 0; i--) {
            if (this.queue[i].replaceKey === replaceKey) {
              this.queue[i].reject(new DOMException("Bản dịch đã được thay bằng nội dung mới", "AbortError"));
              this.queue.splice(i, 1);
            }
          }
        }
        this.queue.push({text, source, target, cacheKey, priority, replaceKey, resolve, reject, epoch: this.epoch});
        this.drain();
      });
    }
    drain() {
      if (this.running || !this.queue.length) return;
      this.running = true;
      let index = 0;
      for (let i = 1; i < this.queue.length; i++) {
        if (this.queue[i].priority > this.queue[index].priority) index = i;
      }
      const job = this.queue.splice(index, 1)[0];
      (async () => {
        try {
          if (job.epoch !== this.epoch) throw new DOMException("Translator đã bị đóng", "AbortError");
          const translator = await this.prepare(job.source, job.target);
          if (job.epoch !== this.epoch) throw new DOMException("Translator đã bị đóng", "AbortError");
          const output = await translator.translate(job.text);
          if (job.epoch !== this.epoch) throw new DOMException("Translator đã bị đóng", "AbortError");
          this.cache.set(job.cacheKey, output);
          if (this.cache.size > this.cacheLimit) this.cache.delete(this.cache.keys().next().value);
          job.resolve(output);
        } catch (error) { job.reject(error); }
        finally { this.running = false; this.drain(); }
      })();
    }
    destroy() {
      ++this.epoch;
      while (this.queue.length) {
        this.queue.shift().reject(new DOMException("Translator đã bị đóng", "AbortError"));
      }
      for (const instance of this.instances.values()) {
        try { instance.destroy?.(); } catch (_) { /* Nothing else to do. */ }
      }
      this.instances.clear();
      this.pending.clear();
      this.cache.clear();
    }
  }
  scope.BilingualTranslator = OfflineTranslator;
})(globalThis);
