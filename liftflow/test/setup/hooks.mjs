// Module hooks for running src/lib under plain Node.
// - src uses bundler-style extensionless relative imports ("./units"), so retry those with ".js".
// - package.json has no "type", so src/*.js would be syntax-sniffed and Node would warn
//   (MODULE_TYPELESS_PACKAGE_JSON). Declaring them as ES modules up front avoids that.
const SRC = new URL("../../src/", import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[cm]?js$/.test(specifier)) {
      return nextResolve(`${specifier}.js`, context);
    }
    throw error;
  }
}

export async function load(url, context, nextLoad) {
  if (url.startsWith(SRC) && url.endsWith(".js")) {
    return nextLoad(url, { ...context, format: "module" });
  }
  return nextLoad(url, context);
}
