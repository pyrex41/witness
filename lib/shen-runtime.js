// CommonJS entry for the pinned ESM ShenScript release. Every construction
// installs a fresh kernel; only immutable imported modules are shared.
let modules;

module.exports = class Shen {
  constructor(options = {}) {
    return (async () => {
      modules ||= Promise.all([import('shen-script'), import('shen-script/streams')]);
      const [{ createShen }, { stdStreamOptions }] = await modules;
      const std = stdStreamOptions();
      return createShen({
        ...std,
        ...options,
        isInStream: x => !!(
          (options.isInStream && options.isInStream(x)) ||
          (options.InStream && x instanceof options.InStream) || std.isInStream(x)),
        isOutStream: x => !!(
          (options.isOutStream && options.isOutStream(x)) ||
          (options.OutStream && x instanceof options.OutStream) || std.isOutStream(x)),
      });
    })();
  }
};
