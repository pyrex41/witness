// Explicit historical/experimental profiles. With no selection, use production.
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const mode = process.env.WITNESS_RUNTIME || 'production';
if (!['production', 'vendored', 'release', 'adaptive'].includes(mode)) throw Error('Unknown runtime');
if (mode !== 'production') {
  const target = require.resolve('../../lib/shen-runtime.js');
  const Vendored = require('../../vendor/shen-script/lib/shen.js');
  const root = process.env.WITNESS_RELEASE_ROOT;
  if (mode !== 'vendored' && (!root || !path.isAbsolute(root))) throw Error('Absolute WITNESS_RELEASE_ROOT required');
  const get = name => import(pathToFileURL(path.join(root, 'lib', name)).href);
  let factory;
  const create = async (options = {}) => {
    const original = options;
    if (mode !== 'vendored') {
      const { stdStreamOptions } = await get('streams.node.js');
      const std = stdStreamOptions();
      options = { ...std, ...original,
        isInStream: x => (original.isInStream && original.isInStream(x)) || (original.InStream && x instanceof original.InStream) || std.isInStream(x),
        isOutStream: x => (original.isOutStream && original.isOutStream(x)) || (original.OutStream && x instanceof original.OutStream) || std.isOutStream(x) };
    }
    if (process.env.WITNESS_CAPTURE_OUTPUT) {
      const chunks = [];
      const sink = Object.create(original.OutStream.prototype);
      sink.write = b => { chunks.push(String.fromCharCode(b)); return b; };
      sink.writeString = s => { chunks.push(s); return s; };
      options = { ...options, stoutput: sink, sterror: sink };
      globalThis.witnessCapturedOutput = chunks;
    }
    if (mode === 'vendored') return new Vendored(options);
    if (!factory) factory = (async () => {
      if (mode === 'release') return (await get('shen.node.js')).createShen;
      const [backend, config, frontend, lower, install, kernel] = await Promise.all([
        get('backend.js'), get('config.node.js'), get('frontend.node.js'),
        get('aot-adaptive.js'), get('aot-adaptive-runtime.js'),
        import(pathToFileURL(process.env.WITNESS_ADAPTIVE_KERNEL).href)
      ]);
      return options => kernel.default(install.default(backend.default({
        ...config.default, ...options, aotAdaptive: lower.default
      }))).then(frontend.default);
    })();
    return (await factory)(options);
  };
  require.cache[target] = { id: target, filename: target, loaded: true,
    exports: class Shen { constructor(options) { return create(options); } } };
}
