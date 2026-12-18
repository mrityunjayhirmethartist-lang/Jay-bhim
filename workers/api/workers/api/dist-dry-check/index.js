var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to2, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to2, key) && key !== except)
        __defProp(to2, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to2;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// (disabled):crypto
var require_crypto = __commonJS({
  "(disabled):crypto"() {
  }
});

// node_modules/hono/dist/http-exception.js
var HTTPException = class extends Error {
  static {
    __name(this, "HTTPException");
  }
  res;
  status;
  /**
  * Creates an instance of `HTTPException`.
  * @param status - HTTP status code for the exception. Defaults to 500.
  * @param options - Additional options for the exception.
  */
  constructor(status = 500, options) {
    super(options?.message, { cause: options?.cause });
    this.res = options?.res;
    this.status = status;
  }
  /**
  * Returns the response object associated with the exception.
  * If a response object is not provided, a new response is created with the error message and status code.
  * @returns The response object.
  */
  getResponse() {
    if (this.res) return new Response(this.res.body, {
      status: this.status,
      headers: this.res.headers
    });
    return new Response(this.message, { status: this.status });
  }
};

// node_modules/hono/dist/request/constants.js
var GET_MATCH_RESULT = /* @__PURE__ */ Symbol();

// node_modules/hono/dist/utils/buffer.js
var bufferToFormData = /* @__PURE__ */ __name((arrayBuffer, contentType) => {
  return new Response(arrayBuffer, { headers: { "Content-Type": contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
}, "bufferToFormData");

// node_modules/hono/dist/utils/body.js
var MAX_NESTED_OBJECTS = 1e4;
var isRawRequest = /* @__PURE__ */ __name((request) => "headers" in request, "isRawRequest");
var parseBody = /* @__PURE__ */ __name(async (request, options = /* @__PURE__ */ Object.create(null)) => {
  const { all = false, dot = false } = options;
  const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded") return parseFormData(request, {
    all,
    dot
  });
  return {};
}, "parseBody");
async function parseFormData(request, options) {
  if (!isRawRequest(request) && request.bodyCache.formData) return convertFormDataToBodyData(await request.bodyCache.formData, options);
  const headers = isRawRequest(request) ? request.headers : request.raw.headers;
  const arrayBuffer = await request.arrayBuffer();
  const formDataPromise = bufferToFormData(arrayBuffer, headers.get("Content-Type") || "");
  if (!isRawRequest(request)) request.bodyCache.formData = formDataPromise;
  const formData = await formDataPromise;
  if (formData) return convertFormDataToBodyData(formData, options);
  return {};
}
__name(parseFormData, "parseFormData");
function convertFormDataToBodyData(formData, options) {
  const form = /* @__PURE__ */ Object.create(null);
  const nestingState = { count: 0 };
  formData.forEach((value, key) => {
    if (!(options.all || key.endsWith("[]"))) form[key] = value;
    else handleParsingAllValues(form, key, value);
  });
  if (options.dot) Object.entries(form).forEach(([key, value]) => {
    if (key.includes(".")) {
      handleParsingNestedValues(form, key, value, nestingState);
      delete form[key];
    }
  });
  return form;
}
__name(convertFormDataToBodyData, "convertFormDataToBodyData");
var handleParsingAllValues = /* @__PURE__ */ __name((form, key, value) => {
  if (form[key] !== void 0) {
    if (Array.isArray(form[key])) form[key].push(value);
    else form[key] = [form[key], value];
  } else if (!key.endsWith("[]")) form[key] = value;
  else form[key] = [value];
}, "handleParsingAllValues");
var handleParsingNestedValues = /* @__PURE__ */ __name((form, key, value, state) => {
  if (/(?:^|\.)(?:__proto__|constructor\.prototype)\./.test(key)) return;
  let nestedForm = form;
  const keys = key.split(".", 34);
  if (keys.length > 33) throwNestingLimitExceeded();
  keys.forEach((key2, index) => {
    if (index === keys.length - 1) nestedForm[key2] = value;
    else {
      if (!nestedForm[key2] || typeof nestedForm[key2] !== "object" || Array.isArray(nestedForm[key2]) || nestedForm[key2] instanceof File) {
        if (state.count++ >= MAX_NESTED_OBJECTS) throwNestingLimitExceeded();
        nestedForm[key2] = /* @__PURE__ */ Object.create(null);
      }
      nestedForm = nestedForm[key2];
    }
  });
}, "handleParsingNestedValues");
var throwNestingLimitExceeded = /* @__PURE__ */ __name(() => {
  throw new Error("Nesting limit exceeded");
}, "throwNestingLimitExceeded");

// node_modules/hono/dist/utils/url.js
var splitPath = /* @__PURE__ */ __name((path) => {
  const paths = path.split("/");
  if (paths[0] === "") paths.shift();
  return paths;
}, "splitPath");
var splitRoutingPath = /* @__PURE__ */ __name((routePath2) => {
  const { groups, path } = extractGroupsFromPath(routePath2);
  const paths = splitPath(path);
  return replaceGroupMarks(paths, groups);
}, "splitRoutingPath");
var extractGroupsFromPath = /* @__PURE__ */ __name((path) => {
  const groups = [];
  path = path.replace(/\{[^}]+\}/g, (match2, index) => {
    const mark = `@${index}`;
    groups.push([mark, match2]);
    return mark;
  });
  return {
    groups,
    path
  };
}, "extractGroupsFromPath");
var replaceGroupMarks = /* @__PURE__ */ __name((paths, groups) => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i];
    for (let j = paths.length - 1; j >= 0; j--) if (paths[j].includes(mark)) {
      paths[j] = paths[j].replace(mark, groups[i][1]);
      break;
    }
  }
  return paths;
}, "replaceGroupMarks");
var patternCache = {};
var getPattern = /* @__PURE__ */ __name((label, next) => {
  if (label === "*") return "*";
  const match2 = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
  if (match2) {
    const cacheKey = `${label}#${next}`;
    if (!patternCache[cacheKey]) {
      if (match2[2]) patternCache[cacheKey] = next === "" ? [
        cacheKey,
        match2[1],
        new RegExp(`^(?:${match2[2]})(?=/$)`)
      ] : next && next[0] !== ":" && next[0] !== "*" ? [
        cacheKey,
        match2[1],
        new RegExp(`^(?:${match2[2]})(?=/${next})`)
      ] : [
        label,
        match2[1],
        new RegExp(`^(?:${match2[2]})$`)
      ];
      else patternCache[cacheKey] = [
        label,
        match2[1],
        true
      ];
    }
    return patternCache[cacheKey];
  }
  return null;
}, "getPattern");
var tryDecode = /* @__PURE__ */ __name((str, decoder) => {
  try {
    return decoder(str);
  } catch {
    return str.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match2) => {
      try {
        return decoder(match2);
      } catch {
        return match2;
      }
    });
  }
}, "tryDecode");
var decodeURIWithPreservedPercent = /* @__PURE__ */ __name((value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value), "decodeURIWithPreservedPercent");
var getPath = /* @__PURE__ */ __name((request) => {
  const url = request.url;
  const start = url.charCodeAt(0) === 47 ? 0 : url.indexOf("/", url.indexOf(":") + 4);
  let i = start;
  for (; i < url.length; i++) {
    const charCode = url.charCodeAt(i);
    if (charCode === 37) {
      const queryIndex = url.indexOf("?", i);
      const hashIndex = url.indexOf("#", i);
      const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
      const path = url.slice(start, end);
      const decoded = tryDecode(path, decodeURIWithPreservedPercent);
      if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
        const rewritten = new URL("http://localhost");
        rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
        if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded) return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
      }
      return decoded;
    } else if (charCode === 63 || charCode === 35) break;
  }
  return url.slice(start, i);
}, "getPath");
var getPathNoStrict = /* @__PURE__ */ __name((request) => {
  const result = getPath(request);
  return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
}, "getPathNoStrict");
var mergePath = /* @__PURE__ */ __name((base, sub, ...rest) => {
  if (rest.length) sub = mergePath(sub, ...rest);
  return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
}, "mergePath");
var checkOptionalParameter = /* @__PURE__ */ __name((path) => {
  if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":")) return null;
  const segments = path.split("/");
  const results = [];
  let basePath = "";
  segments.forEach((segment) => {
    if (segment !== "" && !/\:/.test(segment)) basePath += "/" + segment;
    else if (/\:/.test(segment)) {
      if (segment.charCodeAt(segment.length - 1) === 63) {
        if (results.length === 0 && basePath === "") results.push("/");
        else results.push(basePath);
        const optionalSegment = segment.slice(0, -1);
        basePath += "/" + optionalSegment;
        results.push(basePath);
      } else basePath += "/" + segment;
    }
  });
  return results.filter((v2, i, a2) => a2.indexOf(v2) === i);
}, "checkOptionalParameter");
var tryDecodeURIComponent = /* @__PURE__ */ __name((str) => str.indexOf("%") !== -1 ? tryDecode(str, decodeURIComponent_) : str, "tryDecodeURIComponent");
var _decodeURI = /* @__PURE__ */ __name((value) => {
  if (value.indexOf("+") !== -1) value = value.replace(/\+/g, " ");
  return tryDecodeURIComponent(value);
}, "_decodeURI");
var _getQueryParam = /* @__PURE__ */ __name((url, key, multiple) => {
  const hashIndex = url.indexOf("#", 8);
  if (hashIndex !== -1) url = url.slice(0, hashIndex);
  let encoded;
  if (!multiple && key && !/[%+&=]/.test(key)) {
    const queryIndex = url.indexOf("?", 8);
    let keyIndex2 = queryIndex;
    if (keyIndex2 === -1) return;
    if (!url.startsWith(key, keyIndex2 + 1)) keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    while (keyIndex2 !== -1) {
      const trailingKeyCode = url.charCodeAt(keyIndex2 + key.length + 1);
      if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
        if (keyIndex2 > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex2))) break;
        if (trailingKeyCode === 61) {
          const valueIndex = keyIndex2 + key.length + 2;
          const endIndex = url.indexOf("&", valueIndex);
          return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
        }
        return "";
      }
      keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    }
    encoded = /[%+]/.test(url);
    if (!encoded) return;
  }
  const results = /* @__PURE__ */ Object.create(null);
  encoded ??= /[%+]/.test(url);
  let keyIndex = url.indexOf("?", 8);
  while (keyIndex !== -1) {
    const nextKeyIndex = url.indexOf("&", keyIndex + 1);
    let valueIndex = url.indexOf("=", keyIndex);
    if (valueIndex > nextKeyIndex && nextKeyIndex !== -1) valueIndex = -1;
    let name = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
    if (encoded) name = _decodeURI(name);
    keyIndex = nextKeyIndex;
    if (name === "") continue;
    let value;
    if (valueIndex === -1) value = "";
    else {
      value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
      if (encoded) value = _decodeURI(value);
    }
    if (multiple) {
      if (!(results[name] && Array.isArray(results[name]))) results[name] = [];
      results[name].push(value);
    } else results[name] ??= value;
  }
  return key ? results[key] : results;
}, "_getQueryParam");
var getQueryParam = _getQueryParam;
var getQueryParams = /* @__PURE__ */ __name((url, key) => {
  return _getQueryParam(url, key, true);
}, "getQueryParams");
var decodeURIComponent_ = decodeURIComponent;

// node_modules/hono/dist/request.js
var HonoRequest = class {
  static {
    __name(this, "HonoRequest");
  }
  /**
  * `.raw` can get the raw Request object.
  *
  * @see {@link https://hono.dev/docs/api/request#raw}
  *
  * @example
  * ```ts
  * // For Cloudflare Workers
  * app.post('/', async (c) => {
  *   const metadata = c.req.raw.cf?.hostMetadata?
  *   ...
  * })
  * ```
  */
  raw;
  #validatedData;
  #matchResult;
  routeIndex = 0;
  /**
  * `.path` can get the pathname of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#path}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const pathname = c.req.path // `/about/me`
  * })
  * ```
  */
  path;
  bodyCache = {};
  constructor(request, path = "/", matchResult = [[]]) {
    this.raw = request;
    this.path = path;
    this.#matchResult = matchResult;
  }
  param(key) {
    return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
  }
  #getDecodedParam(key) {
    const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
    const param = this.#getParamValue(paramKey);
    return param && tryDecodeURIComponent(param);
  }
  #getAllDecodedParams() {
    const decoded = {};
    const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
    for (const key of keys) {
      const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
      if (value !== void 0) decoded[key] = tryDecodeURIComponent(value);
    }
    return decoded;
  }
  #getParamValue(paramKey) {
    return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
  }
  query(key) {
    return getQueryParam(this.url, key);
  }
  queries(key) {
    return getQueryParams(this.url, key);
  }
  header(name) {
    if (name) return this.raw.headers.get(name) ?? void 0;
    const headerData = /* @__PURE__ */ Object.create(null);
    this.raw.headers.forEach((value, key) => {
      headerData[key] = value;
    });
    return headerData;
  }
  async parseBody(options) {
    return parseBody(this, options);
  }
  #cachedBody = /* @__PURE__ */ __name((key) => {
    const { bodyCache, raw: raw2 } = this;
    const cachedBody = bodyCache[key];
    if (cachedBody) return cachedBody;
    for (const anyCachedKey in bodyCache) return bodyCache[anyCachedKey].then((body) => {
      if (anyCachedKey === "json") body = JSON.stringify(body);
      const contentType = anyCachedKey === "formData" ? void 0 : raw2.headers.get("content-type");
      return new Response(body, { headers: contentType ? { "Content-Type": contentType } : void 0 })[key]();
    });
    return bodyCache[key] = raw2[key]();
  }, "#cachedBody");
  /**
  * `.json()` can parse Request body of type `application/json`
  *
  * @see {@link https://hono.dev/docs/api/request#json}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.json()
  * })
  * ```
  */
  json() {
    return this.#cachedBody("text").then((text) => JSON.parse(text));
  }
  /**
  * `.text()` can parse Request body of type `text/plain`
  *
  * @see {@link https://hono.dev/docs/api/request#text}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.text()
  * })
  * ```
  */
  text() {
    return this.#cachedBody("text");
  }
  /**
  * `.arrayBuffer()` parse Request body as an `ArrayBuffer`
  *
  * @see {@link https://hono.dev/docs/api/request#arraybuffer}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.arrayBuffer()
  * })
  * ```
  */
  arrayBuffer() {
    return this.#cachedBody("arrayBuffer");
  }
  /**
  * `.bytes()` parses the request body as a `Uint8Array`.
  *
  * @see {@link https://hono.dev/docs/api/request#bytes}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.bytes()
  * })
  * ```
  */
  bytes() {
    return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
  }
  /**
  * Parses the request body as a `Blob`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.blob();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#blob
  */
  blob() {
    return this.#cachedBody("blob");
  }
  /**
  * Parses the request body as `FormData`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.formData();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#formdata
  */
  formData() {
    return this.#cachedBody("formData");
  }
  /**
  * Adds validated data to the request.
  *
  * @param target - The target of the validation.
  * @param data - The validated data to add.
  */
  addValidatedData(target, data) {
    (this.#validatedData ??= {})[target] = data;
  }
  valid(target) {
    return this.#validatedData?.[target];
  }
  /**
  * `.url` can get the request url strings.
  *
  * @see {@link https://hono.dev/docs/api/request#url}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const url = c.req.url // `http://localhost:8787/about/me`
  *   ...
  * })
  * ```
  */
  get url() {
    return this.raw.url;
  }
  /**
  * `.method` can get the method name of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#method}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const method = c.req.method // `GET`
  * })
  * ```
  */
  get method() {
    return this.raw.method;
  }
  get [GET_MATCH_RESULT]() {
    return this.#matchResult;
  }
  /**
  * `.matchedRoutes` can return a matched route in the handler
  *
  * @deprecated
  *
  * Use matchedRoutes helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#matchedroutes}
  *
  * @example
  * ```ts
  * app.use('*', async function logger(c, next) {
  *   await next()
  *   c.req.matchedRoutes.forEach(({ handler, method, path }, i) => {
  *     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
  *     console.log(
  *       method,
  *       ' ',
  *       path,
  *       ' '.repeat(Math.max(10 - path.length, 0)),
  *       name,
  *       i === c.req.routeIndex ? '<- respond from here' : ''
  *     )
  *   })
  * })
  * ```
  */
  get matchedRoutes() {
    return this.#matchResult[0].map(([[, route]]) => route);
  }
  /**
  * `.routePath` can retrieve the path registered within the handler
  *
  * @deprecated
  *
  * Use routePath helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#routepath}
  *
  * @example
  * ```ts
  * app.get('/posts/:id', (c) => {
  *   return c.json({ path: c.req.routePath })
  * })
  * ```
  */
  get routePath() {
    return this.#matchResult[0].map(([[, route]]) => route)[this.routeIndex].path;
  }
};

// node_modules/hono/dist/utils/html.js
var HtmlEscapedCallbackPhase = {
  Stringify: 1,
  BeforeStream: 2,
  Stream: 3
};
var raw = /* @__PURE__ */ __name((value, callbacks) => {
  const escapedString = new String(value);
  escapedString.isEscaped = true;
  escapedString.callbacks = callbacks;
  return escapedString;
}, "raw");
var resolveCallback = /* @__PURE__ */ __name(async (str, phase, preserveCallbacks, context, buffer) => {
  if (typeof str === "object" && !(str instanceof String)) {
    if (!(str instanceof Promise)) str = str.toString();
    if (str instanceof Promise) str = await str;
  }
  const callbacks = str.callbacks;
  if (!callbacks?.length) return Promise.resolve(str);
  if (buffer) buffer[0] += str;
  else buffer = [str];
  const resStr = Promise.all(callbacks.map((c) => c({
    phase,
    buffer,
    context
  }))).then((res) => Promise.all(res.filter(Boolean).map((str2) => resolveCallback(str2, phase, false, context, buffer))).then(() => buffer[0]));
  if (preserveCallbacks) return raw(await resStr, callbacks);
  else return resStr;
}, "resolveCallback");

// node_modules/hono/dist/context.js
var TEXT_PLAIN = "text/plain; charset=UTF-8";
var setDefaultContentType = /* @__PURE__ */ __name((contentType, headers) => {
  return {
    "Content-Type": contentType,
    ...headers
  };
}, "setDefaultContentType");
var createResponseInstance = /* @__PURE__ */ __name((body, init) => new Response(body, init), "createResponseInstance");
var Context = class {
  static {
    __name(this, "Context");
  }
  #rawRequest;
  #req;
  /**
  * `.env` can get bindings (environment variables, secrets, KV namespaces, D1 database, R2 bucket etc.) in Cloudflare Workers.
  *
  * @see {@link https://hono.dev/docs/api/context#env}
  *
  * @example
  * ```ts
  * // Environment object for Cloudflare Workers
  * app.get('*', async c => {
  *   const counter = c.env.COUNTER
  * })
  * ```
  */
  env = {};
  #var;
  finalized = false;
  /**
  * `.error` can get the error object from the middleware if the Handler throws an error.
  *
  * @see {@link https://hono.dev/docs/api/context#error}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   await next()
  *   if (c.error) {
  *     // do something...
  *   }
  * })
  * ```
  */
  error;
  #status;
  #executionCtx;
  #res;
  #layout;
  #renderer;
  #notFoundHandler;
  #preparedHeaders;
  #matchResult;
  #path;
  /**
  * Creates an instance of the Context class.
  *
  * @param req - The Request object.
  * @param options - Optional configuration options for the context.
  */
  constructor(req, options) {
    this.#rawRequest = req;
    if (options) {
      this.#executionCtx = options.executionCtx;
      this.env = options.env;
      this.#notFoundHandler = options.notFoundHandler;
      this.#path = options.path;
      this.#matchResult = options.matchResult;
    }
  }
  /**
  * `.req` is the instance of {@link HonoRequest}.
  */
  get req() {
    this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
    return this.#req;
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#event}
  * The FetchEvent associated with the current request.
  *
  * @throws Will throw an error if the context does not have a FetchEvent.
  */
  get event() {
    if (this.#executionCtx && "respondWith" in this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no FetchEvent");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#executionctx}
  * The ExecutionContext associated with the current request.
  *
  * @throws Will throw an error if the context does not have an ExecutionContext.
  */
  get executionCtx() {
    if (this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no ExecutionContext");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#res}
  * The Response object for the current request.
  */
  get res() {
    return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
  }
  /**
  * Sets the Response object for the current request.
  *
  * @param _res - The Response object to set.
  */
  set res(_res) {
    if (this.#res && _res) {
      _res = createResponseInstance(_res.body, _res);
      for (const [k, v2] of this.#res.headers.entries()) {
        if (k === "content-type") continue;
        if (k === "set-cookie") {
          const cookies = this.#res.headers.getSetCookie();
          _res.headers.delete("set-cookie");
          for (const cookie of cookies) _res.headers.append("set-cookie", cookie);
        } else _res.headers.set(k, v2);
      }
    }
    this.#res = _res;
    this.finalized = true;
  }
  /**
  * `.render()` can create a response within a layout.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   return c.render('Hello!')
  * })
  * ```
  */
  render = /* @__PURE__ */ __name((...args) => {
    this.#renderer ??= (content) => this.html(content);
    return this.#renderer(...args);
  }, "render");
  /**
  * Sets the layout for the response.
  *
  * @param layout - The layout to set.
  * @returns The layout function.
  */
  setLayout = /* @__PURE__ */ __name((layout) => this.#layout = layout, "setLayout");
  /**
  * Gets the current layout for the response.
  *
  * @returns The current layout function.
  */
  getLayout = /* @__PURE__ */ __name(() => this.#layout, "getLayout");
  /**
  * `.setRenderer()` can set the layout in the custom middleware.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```tsx
  * app.use('*', async (c, next) => {
  *   c.setRenderer((content) => {
  *     return c.html(
  *       <html>
  *         <body>
  *           <p>{content}</p>
  *         </body>
  *       </html>
  *     )
  *   })
  *   await next()
  * })
  * ```
  */
  setRenderer = /* @__PURE__ */ __name((renderer) => {
    this.#renderer = renderer;
  }, "setRenderer");
  /**
  * `.header()` can set headers.
  *
  * @see {@link https://hono.dev/docs/api/context#header}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *
  *   // Append multiple headers using the append option (e.g. Vary)
  *   c.header('Vary', 'Accept-Encoding', { append: true })
  *   c.header('Vary', 'User-Agent', { append: true })
  *
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  header = /* @__PURE__ */ __name((name, value, options) => {
    if (this.finalized && !this.#res.bodyUsed) this.#res = createResponseInstance(this.#res.body, this.#res);
    const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
    if (value === void 0) headers.delete(name);
    else if (options?.append) headers.append(name, value);
    else headers.set(name, value);
  }, "header");
  status = /* @__PURE__ */ __name((status) => {
    this.#status = status;
  }, "status");
  /**
  * `.set()` can set the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   c.set('message', 'Hono is hot!!')
  *   await next()
  * })
  * ```
  */
  set = /* @__PURE__ */ __name((key, value) => {
    this.#var ??= /* @__PURE__ */ new Map();
    this.#var.set(key, value);
  }, "set");
  /**
  * `.get()` can use the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   const message = c.get('message')
  *   return c.text(`The message is "${message}"`)
  * })
  * ```
  */
  get = /* @__PURE__ */ __name((key) => {
    return this.#var ? this.#var.get(key) : void 0;
  }, "get");
  /**
  * `.var` can access the value of a variable.
  *
  * @see {@link https://hono.dev/docs/api/context#var}
  *
  * @example
  * ```ts
  * const result = c.var.client.oneMethod()
  * ```
  */
  get var() {
    if (!this.#var) return {};
    return Object.fromEntries(this.#var);
  }
  #newResponse(data, arg, headers) {
    let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
    if (typeof arg === "object" && arg.headers) {
      responseHeaders ??= new Headers();
      for (const [key, value] of new Headers(arg.headers)) if (key === "set-cookie") responseHeaders.append(key, value);
      else responseHeaders.set(key, value);
    }
    if (headers) {
      if (!responseHeaders) {
        let count = 0;
        for (const k in headers) if (++count > 1 || typeof headers[k] !== "string") {
          responseHeaders = new Headers();
          break;
        }
      }
      if (responseHeaders) for (const k in headers) {
        const v2 = headers[k];
        if (typeof v2 === "string") responseHeaders.set(k, v2);
        else {
          responseHeaders.delete(k);
          for (const v22 of v2) responseHeaders.append(k, v22);
        }
      }
    }
    const status = typeof arg === "number" ? arg : arg?.status ?? this.#status;
    return createResponseInstance(data, {
      status,
      headers: responseHeaders ?? headers
    });
  }
  newResponse = /* @__PURE__ */ __name((...args) => this.#newResponse(...args), "newResponse");
  /**
  * `.body()` can return the HTTP response.
  * You can set headers with `.header()` and set HTTP status code with `.status`.
  * This can also be set in `.text()`, `.json()` and so on.
  *
  * @see {@link https://hono.dev/docs/api/context#body}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *   // Set HTTP status code
  *   c.status(201)
  *
  *   // Return the response body
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  body = /* @__PURE__ */ __name((data, arg, headers) => this.#newResponse(data, arg, headers), "body");
  /**
  * `.text()` can render text as `Content-Type:text/plain`.
  *
  * @see {@link https://hono.dev/docs/api/context#text}
  *
  * @example
  * ```ts
  * app.get('/say', (c) => {
  *   return c.text('Hello!')
  * })
  * ```
  */
  text = /* @__PURE__ */ __name((text, arg, headers) => {
    return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text) : this.#newResponse(text, arg, setDefaultContentType(TEXT_PLAIN, headers));
  }, "text");
  /**
  * `.json()` can render JSON as `Content-Type:application/json`.
  *
  * @see {@link https://hono.dev/docs/api/context#json}
  *
  * @example
  * ```ts
  * app.get('/api', (c) => {
  *   return c.json({ message: 'Hello!' })
  * })
  * ```
  */
  json = /* @__PURE__ */ __name((object, arg, headers) => {
    return this.#newResponse(JSON.stringify(object), arg, setDefaultContentType("application/json", headers));
  }, "json");
  html = /* @__PURE__ */ __name((html, arg, headers) => {
    const res = /* @__PURE__ */ __name((html2) => this.#newResponse(html2, arg, setDefaultContentType("text/html; charset=UTF-8", headers)), "res");
    return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
  }, "html");
  /**
  * `.redirect()` can Redirect, default status code is 302.
  *
  * @see {@link https://hono.dev/docs/api/context#redirect}
  *
  * @example
  * ```ts
  * app.get('/redirect', (c) => {
  *   return c.redirect('/')
  * })
  * app.get('/redirect-permanently', (c) => {
  *   return c.redirect('/', 301)
  * })
  * ```
  */
  redirect = /* @__PURE__ */ __name((location, status) => {
    const locationString = String(location);
    this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
    return this.newResponse(null, status ?? 302);
  }, "redirect");
  /**
  * `.notFound()` can return the Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/context#notfound}
  *
  * @example
  * ```ts
  * app.get('/notfound', (c) => {
  *   return c.notFound()
  * })
  * ```
  */
  notFound = /* @__PURE__ */ __name(() => {
    this.#notFoundHandler ??= () => createResponseInstance();
    return this.#notFoundHandler(this);
  }, "notFound");
};

// node_modules/hono/dist/compose.js
var compose = /* @__PURE__ */ __name((middleware, onError, onNotFound) => {
  return (context, next) => {
    let index = -1;
    return dispatch(0);
    async function dispatch(i) {
      if (i <= index) throw new Error("next() called multiple times");
      index = i;
      let res;
      let isError = false;
      let handler;
      if (middleware[i]) {
        handler = middleware[i][0][0];
        context.req.routeIndex = i;
      } else handler = i === middleware.length && next || void 0;
      if (handler) try {
        res = await handler(context, () => dispatch(i + 1));
      } catch (err) {
        if (err instanceof Error && onError) {
          context.error = err;
          res = await onError(err, context);
          isError = true;
        } else throw err;
      }
      else if (context.finalized === false && onNotFound) res = await onNotFound(context);
      if (res && (context.finalized === false || isError)) context.res = res;
      return context;
    }
    __name(dispatch, "dispatch");
  };
}, "compose");

// node_modules/hono/dist/helper/route/index.js
var matchedRoutes = /* @__PURE__ */ __name((c) => c.req[GET_MATCH_RESULT][0].map(([[, route]]) => route), "matchedRoutes");
var routePath = /* @__PURE__ */ __name((c, index) => matchedRoutes(c).at(index ?? c.req.routeIndex)?.path ?? "", "routePath");

// node_modules/hono/dist/router.js
var METHODS = [
  "get",
  "post",
  "put",
  "delete",
  "options",
  "patch",
  "query"
];
var MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
var UnsupportedPathError = class extends Error {
  static {
    __name(this, "UnsupportedPathError");
  }
};

// node_modules/hono/dist/utils/constants.js
var COMPOSED_HANDLER = "__COMPOSED_HANDLER";

// node_modules/hono/dist/utils/mount.js
var countTrailingSlashes = /* @__PURE__ */ __name((path) => {
  let index = path.length;
  while (index > 0 && path.charCodeAt(index - 1) === 47) index--;
  return path.length - index;
}, "countTrailingSlashes");
var getPathPrefixLength = /* @__PURE__ */ __name((c, pathPrefix, routePath2) => {
  if (!/[:*]/.test(pathPrefix)) return pathPrefix.length;
  const path = c.req.path;
  const matchResult = c.req[GET_MATCH_RESULT];
  const paramNames = /* @__PURE__ */ new Set();
  let length = 0;
  for (const part of splitRoutingPath(pathPrefix)) {
    if (part[0] === ":" && part.endsWith("}?")) throw new Error(`mount(): Optional regular expression parameters are not supported in "${routePath2}".`);
    const pattern = getPattern(part);
    if (pattern && pattern !== "*") {
      const name = pattern[1];
      if (paramNames.has(name)) throw new Error(`mount(): Duplicate path parameter "${name}" in "${routePath2}".`);
      paramNames.add(name);
    }
    if (pattern && pattern !== "*" && pattern[2] !== true) {
      const value = matchResult.length === 2 ? matchResult[1][matchResult[0][c.req.routeIndex][1][pattern[1]]] : matchResult[0][c.req.routeIndex][1][pattern[1]];
      length += value.length + 1;
    } else if (pattern || part.endsWith("*")) {
      const end = path.indexOf("/", length + 1);
      length = end === -1 ? path.length : end;
    } else length += part.length + 1;
  }
  return length;
}, "getPathPrefixLength");
var createMountedRequest = /* @__PURE__ */ __name((c, pathPrefix, routePath2) => {
  if (/[^/]\*$/.test(routePath2)) throw new Error(`mount(): Wildcard must follow "/" in "${routePath2}".`);
  const prefixLength = getPathPrefixLength(c, pathPrefix, routePath2);
  const path = c.req.path.slice(prefixLength) || "/";
  if (prefixLength > c.req.path.length || path[0] !== "/" || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawUrl = c.req.raw.url;
  if (/^[^/?#]*\/\/[^/?#\\]*[?#\\]/.test(rawUrl)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawPathEnd = rawUrl.search(/[?#]/);
  const rawTrailingSlashes = countTrailingSlashes(rawPathEnd === -1 ? rawUrl : rawUrl.slice(0, rawPathEnd));
  if (rawTrailingSlashes > 1 && countTrailingSlashes(c.req.path) === rawTrailingSlashes - 1) throw new HTTPException(400, { message: "Invalid mounted path" });
  const url = new URL(rawUrl);
  url.pathname = path.replace(/[\\\t\n\r]/g, encodeURIComponent);
  if (path.includes("%")) {
    let decoded;
    try {
      decoded = decodeURI(path);
    } catch {
    }
    if (decoded === void 0) {
      if (tryDecode(url.pathname, (value) => decodeURI(value.replace(/%25/g, "%2525"))) !== path) throw new HTTPException(400, { message: "Invalid mounted path" });
    }
  }
  return new Request(url, c.req.raw);
}, "createMountedRequest");

// node_modules/hono/dist/hono-base.js
var notFoundHandler = /* @__PURE__ */ __name((c) => {
  return c.text("404 Not Found", 404);
}, "notFoundHandler");
var errorHandler = /* @__PURE__ */ __name((err, c) => {
  if ("getResponse" in err) {
    const res = err.getResponse();
    return c.newResponse(res.body, res);
  }
  console.error(err);
  return c.text("Internal Server Error", 500);
}, "errorHandler");
var Hono = class Hono2 {
  static {
    __name(this, "Hono");
  }
  get;
  post;
  put;
  delete;
  options;
  patch;
  query;
  all;
  on;
  use;
  router;
  getPath;
  _basePath = "/";
  #path = "/";
  routes = [];
  constructor(options = {}) {
    [...METHODS, "all"].forEach((method) => {
      this[method] = (args1, ...args) => {
        const methodName = method.toUpperCase();
        if (typeof args1 === "string") this.#path = args1;
        else this.#addRoute(methodName, this.#path, args1);
        args.forEach((handler) => {
          this.#addRoute(methodName, this.#path, handler);
        });
        return this;
      };
    });
    this.on = (method, path, ...handlers) => {
      for (const p of [path].flat()) {
        this.#path = p;
        for (const m of [method].flat()) {
          const methodName = m.toUpperCase();
          for (const handler of handlers) this.#addRoute(methodName, this.#path, handler);
        }
      }
      return this;
    };
    this.use = (arg1, ...handlers) => {
      if (typeof arg1 === "string") this.#path = arg1;
      else {
        this.#path = "*";
        handlers.unshift(arg1);
      }
      handlers.forEach((handler) => {
        this.#addRoute("ALL", this.#path, handler);
      });
      return this;
    };
    const { strict, ...optionsWithoutStrict } = options;
    Object.assign(this, optionsWithoutStrict);
    this.getPath = strict ?? true ? options.getPath ?? getPath : getPathNoStrict;
  }
  #clone() {
    const clone = new Hono2({
      router: this.router,
      getPath: this.getPath
    });
    clone.errorHandler = this.errorHandler;
    clone.#notFoundHandler = this.#notFoundHandler;
    clone.routes = this.routes;
    return clone;
  }
  #notFoundHandler = notFoundHandler;
  errorHandler = errorHandler;
  /**
  * `.route()` allows grouping other Hono instance in routes.
  *
  * @see {@link https://hono.dev/docs/api/routing#grouping}
  *
  * @param {string} path - base Path
  * @param {Hono} app - other Hono instance
  * @returns {Hono} routed Hono instance
  *
  * @example
  * ```ts
  * const app = new Hono()
  * const app2 = new Hono()
  *
  * app2.get("/user", (c) => c.text("user"))
  * app.route("/api", app2) // GET /api/user
  * ```
  */
  route(path, app) {
    const subApp = this.basePath(path);
    app.routes.map((r) => {
      let handler;
      if (app.errorHandler === errorHandler) handler = r.handler;
      else {
        handler = /* @__PURE__ */ __name(async (c, next) => (await compose([], app.errorHandler)(c, () => r.handler(c, next))).res, "handler");
        handler[COMPOSED_HANDLER] = r.handler;
      }
      subApp.#addRoute(r.method, r.path, handler, r.basePath);
    });
    return this;
  }
  /**
  * `.basePath()` allows base paths to be specified.
  *
  * @see {@link https://hono.dev/docs/api/routing#base-path}
  *
  * @param {string} path - base Path
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * const api = new Hono().basePath('/api')
  * ```
  */
  basePath(path) {
    const subApp = this.#clone();
    subApp._basePath = mergePath(this._basePath, path);
    return subApp;
  }
  /**
  * `.onError()` handles an error and returns a customized Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#error-handling}
  *
  * @param {ErrorHandler} handler - request Handler for error
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.onError((err, c) => {
  *   console.error(`${err}`)
  *   return c.text('Custom Error Message', 500)
  * })
  * ```
  */
  onError = /* @__PURE__ */ __name((handler) => {
    this.errorHandler = handler;
    return this;
  }, "onError");
  /**
  * `.notFound()` allows you to customize a Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#not-found}
  *
  * @param {NotFoundHandler} handler - request handler for not-found
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.notFound((c) => {
  *   return c.text('Custom 404 Message', 404)
  * })
  * ```
  */
  notFound = /* @__PURE__ */ __name((handler) => {
    this.#notFoundHandler = handler;
    return this;
  }, "notFound");
  /**
  * `.mount()` allows you to mount applications built with other frameworks into your Hono application.
  *
  * @deprecated Use `mount()` from `hono/mount` instead. `.mount()` will be removed in v5.
  *
  * @see {@link https://hono.dev/docs/api/hono#mount}
  *
  * @param {string} path - base Path
  * @param {Function} applicationHandler - other Request Handler
  * @param {MountOptions} [options] - options of `.mount()`
  * @returns {Hono} mounted Hono instance
  * @throws {Error} If automatic request rewriting encounters duplicate path parameter names or an optional regular expression parameter.
  * @throws {HTTPException} With status 400 if automatic request rewriting cannot safely preserve the routed path.
  *
  * @example
  * ```ts
  * import { Router as IttyRouter } from 'itty-router'
  * import { Hono } from 'hono'
  * // Create itty-router application
  * const ittyRouter = IttyRouter()
  * // GET /itty-router/hello
  * ittyRouter.get('/hello', () => new Response('Hello from itty-router'))
  *
  * const app = new Hono()
  * app.mount('/itty-router', ittyRouter.handle)
  * ```
  *
  * @example
  * ```ts
  * const app = new Hono()
  * // Send the request to another application without modification.
  * app.mount('/app', anotherApp, {
  *   replaceRequest: (req) => req,
  * })
  * ```
  */
  mount(path, applicationHandler, options) {
    let replaceRequest;
    let optionHandler;
    if (options) {
      if (typeof options === "function") optionHandler = options;
      else {
        optionHandler = options.optionHandler;
        if (options.replaceRequest === false) replaceRequest = /* @__PURE__ */ __name((request) => request, "replaceRequest");
        else replaceRequest = options.replaceRequest;
      }
    }
    const getOptions = optionHandler ? (c) => {
      const options2 = optionHandler(c);
      return Array.isArray(options2) ? options2 : [options2];
    } : (c) => {
      let executionContext = void 0;
      try {
        executionContext = c.executionCtx;
      } catch {
      }
      return [c.env, executionContext];
    };
    const defaultReplaceRequest = /* @__PURE__ */ __name((c) => {
      const mountedRoutePath = routePath(c);
      return createMountedRequest(c, mountedRoutePath.replace(/\/?\*$/, ""), mountedRoutePath);
    }, "defaultReplaceRequest");
    const handler = /* @__PURE__ */ __name(async (c, next) => {
      const res = await applicationHandler(replaceRequest ? replaceRequest(c.req.raw) : defaultReplaceRequest(c), ...getOptions(c));
      if (res) return res;
      await next();
    }, "handler");
    this.#addRoute("ALL", /(?:^|\/)\*$/.test(path) ? path : mergePath(path, "*"), handler);
    return this;
  }
  #addRoute(method, path, handler, baseRoutePath) {
    path = mergePath(this._basePath, path);
    const r = {
      basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
      path,
      method,
      handler
    };
    this.router.add(method, path, [handler, r]);
    this.routes.push(r);
  }
  #handleError(err, c) {
    if (err instanceof Error) return this.errorHandler(err, c);
    throw err;
  }
  #dispatch(request, executionCtx, env, method) {
    if (method === "HEAD") return (async () => new Response(null, await this.#dispatch(request, executionCtx, env, "GET")))();
    const path = this.getPath(request, { env });
    const matchResult = this.router.match(method, path);
    const c = new Context(request, {
      path,
      matchResult,
      env,
      executionCtx,
      notFoundHandler: this.#notFoundHandler
    });
    if (matchResult[0].length === 1) {
      let res;
      try {
        res = matchResult[0][0][0][0](c, async () => {
          c.res = await this.#notFoundHandler(c);
        });
      } catch (err) {
        return this.#handleError(err, c);
      }
      return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
    }
    const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
    return (async () => {
      try {
        const context = await composed(c);
        if (!context.finalized) throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
        return context.res;
      } catch (err) {
        return this.#handleError(err, c);
      }
    })();
  }
  /**
  * `.fetch()` will be entry point of your app.
  *
  * @see {@link https://hono.dev/docs/api/hono#fetch}
  *
  * @param {Request} request - request Object of request
  * @param {Env} env - env Object
  * @param {ExecutionContext} executionCtx - context of execution
  * @returns {Response | Promise<Response>} response of request
  *
  */
  fetch = /* @__PURE__ */ __name((request, ...rest) => {
    return this.#dispatch(request, rest[1], rest[0], request.method);
  }, "fetch");
  /**
  * `.request()` is a useful method for testing.
  * You can pass a URL or pathname to send a GET request.
  * app will return a Response object.
  * ```ts
  * test('GET /hello is ok', async () => {
  *   const res = await app.request('/hello')
  *   expect(res.status).toBe(200)
  * })
  * ```
  * @see https://hono.dev/docs/api/hono#request
  */
  request = /* @__PURE__ */ __name((input, requestInit, Env, executionCtx) => {
    if (input instanceof Request) return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
    input = input.toString();
    return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
  }, "request");
  /**
  * `.fire()` automatically adds a global fetch event listener.
  * This can be useful for environments that adhere to the Service Worker API, such as non-ES module Cloudflare Workers.
  * @deprecated
  * Use `fire` from `hono/service-worker` instead.
  * ```ts
  * import { Hono } from 'hono'
  * import { fire } from 'hono/service-worker'
  *
  * const app = new Hono()
  * // ...
  * fire(app)
  * ```
  * @see https://hono.dev/docs/api/hono#fire
  * @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
  * @see https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/
  */
  fire = /* @__PURE__ */ __name(() => {
    addEventListener("fetch", (event) => {
      event.respondWith(this.#dispatch(event.request, event, void 0, event.request.method));
    });
  }, "fire");
};

// node_modules/hono/dist/router/utils.js
var createNullObject = /* @__PURE__ */ __name(() => /* @__PURE__ */ Object.create(null), "createNullObject");

// node_modules/hono/dist/router/reg-exp-router/matcher.js
var emptyParam = [];
function match(method, path) {
  const matchers = this.buildAllMatchers();
  const match2 = /* @__PURE__ */ __name(((method2, path2) => {
    const matcher = matchers[method2] || matchers["ALL"];
    const staticMatch = matcher[2][path2];
    if (staticMatch) return staticMatch;
    const match3 = path2.match(matcher[0]);
    if (!match3) return [[], emptyParam];
    const index = match3.indexOf("", 1);
    return [matcher[1][index], match3];
  }), "match");
  this.match = match2;
  return match2(method, path);
}
__name(match, "match");

// node_modules/hono/dist/router/reg-exp-router/node.js
var LABEL_REG_EXP_STR = "[^/]+";
var ONLY_WILDCARD_REG_EXP_STR = "[^]*";
var TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
var PATH_ERROR = /* @__PURE__ */ Symbol();
var regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
function compareKey(a2, b2) {
  if (a2.length === 1) return b2.length === 1 ? a2 < b2 ? -1 : 1 : -1;
  if (b2.length === 1) return 1;
  if (a2 === "[^]*" || a2 === "(?:|/[^]*)") return b2 === "[^]*" ? -1 : 1;
  else if (b2 === "[^]*" || b2 === "(?:|/[^]*)") return -1;
  if (a2 === "[^/]+") return 1;
  else if (b2 === "[^/]+") return -1;
  return a2.length === b2.length ? a2 < b2 ? -1 : 1 : b2.length - a2.length;
}
__name(compareKey, "compareKey");
var Node = class Node2 {
  static {
    __name(this, "Node");
  }
  #index;
  #varIndex;
  #children = createNullObject();
  insert(tokens, index, paramMap, context, keys) {
    let node = this;
    for (let i = 0, len = tokens.length; i < len; i++) {
      const token = tokens[i];
      const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
        "",
        "",
        ONLY_WILDCARD_REG_EXP_STR
      ] : [
        "",
        "",
        LABEL_REG_EXP_STR
      ] : null : token === "/*" ? [
        "",
        "",
        TAIL_WILDCARD_REG_EXP_STR
      ] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
      let nextNode;
      if (pattern) {
        const name = pattern[1];
        let regexpStr = pattern[2] || "[^/]+";
        if (name && pattern[2]) {
          if (new RegExp(regexpStr).test("")) throw PATH_ERROR;
          regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, "(?:");
          if (/\((?!\?:)/.test(regexpStr)) throw PATH_ERROR;
          if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) throw PATH_ERROR;
        }
        keys.push(regexpStr);
        nextNode = node.#children[regexpStr];
        if (!nextNode) {
          if (regexpStr !== "[^]*" && regexpStr !== "(?:|/[^]*)") {
            for (const k in node.#children) if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          }
          nextNode = node.#children[regexpStr] = new Node2();
        }
        if (name !== "") {
          nextNode.#varIndex ??= context.varIndex++;
          paramMap.push([name, nextNode.#varIndex]);
        }
      } else {
        keys.push(token);
        nextNode = node.#children[token];
        if (!nextNode) {
          for (const k in node.#children) if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          nextNode = node.#children[token] = new Node2();
        }
      }
      node = nextNode;
    }
    if (node.#index !== void 0) throw PATH_ERROR;
    node.#index = index;
  }
  buildRegExpStr() {
    const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
      const c = this.#children[k];
      const childStr = c.buildRegExpStr();
      return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
    }).filter(Boolean);
    if (typeof this.#index === "number" && this.#index !== -1) strList.unshift(`#${this.#index}`);
    if (strList.length === 0) return "";
    if (strList.length === 1) return strList[0];
    return "(?:" + strList.join("|") + ")";
  }
};

// node_modules/hono/dist/router/reg-exp-router/trie.js
var Trie = class {
  static {
    __name(this, "Trie");
  }
  #context = { varIndex: 0 };
  #root = new Node();
  #index = 0;
  paths = createNullObject();
  insert(path, isStatic) {
    const keys = [];
    if (isStatic) {
      this.#root.insert(path.split(""), -1, [], this.#context, keys);
      this.paths[path] = [
        -1,
        [],
        keys
      ];
      return;
    }
    const paramAssoc = [];
    const groups = [];
    let markedPath = path;
    for (let i = 0; ; ) {
      let replaced = false;
      markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
        const mark = `@\\${i}`;
        groups[i] = [mark, m];
        i++;
        replaced = true;
        return mark;
      });
      if (!replaced) break;
    }
    const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const [mark] = groups[i];
      for (let j = tokens.length - 1; j >= 0; j--) if (tokens[j].indexOf(mark) !== -1) {
        tokens[j] = tokens[j].replace(mark, groups[i][1]);
        break;
      }
    }
    this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
    this.paths[path] = [
      this.#index++,
      paramAssoc,
      keys
    ];
  }
  buildRegExp() {
    let regexp = this.#root.buildRegExpStr();
    if (regexp === "") return [
      /^$/,
      [],
      []
    ];
    let captureIndex = 0;
    const indexReplacementMap = [];
    const paramReplacementMap = [];
    regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
      if (handlerIndex !== void 0) {
        indexReplacementMap[++captureIndex] = Number(handlerIndex);
        return "$()";
      }
      if (paramIndex !== void 0) {
        paramReplacementMap[Number(paramIndex)] = ++captureIndex;
        return "";
      }
      return "";
    });
    return [
      new RegExp(`^${regexp}`),
      indexReplacementMap,
      paramReplacementMap
    ];
  }
};

// node_modules/hono/dist/router/reg-exp-router/router.js
function endsWithWildcard(keys) {
  const tail = keys[keys.length - 1];
  return tail === "[^]*" || tail === "(?:|/[^]*)";
}
__name(endsWithWildcard, "endsWithWildcard");
function covers(wildcard, target) {
  const last = wildcard.length - 1;
  for (let i = 0; i < last; i++) if (wildcard[i] !== target[i]) return false;
  return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
__name(covers, "covers");
var RegExpRouter = class {
  static {
    __name(this, "RegExpRouter");
  }
  name = "RegExpRouter";
  #handlers;
  #tries;
  constructor() {
    this.#handlers = { ["ALL"]: [] };
    this.#tries = { ["ALL"]: new Trie() };
  }
  #insertPath(method, path) {
    try {
      this.#tries[method].insert(path, !/\*|\/:/.test(path));
    } catch (e) {
      throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
    }
  }
  add(method, path, handler) {
    const handlers = this.#handlers;
    if (!handlers) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    const tries = this.#tries;
    if (!handlers[method]) {
      tries[method] = new Trie();
      handlers[method] = [...handlers["ALL"]];
      for (const p in tries["ALL"].paths) this.#insertPath(method, p);
    }
    if (path === "/*") path = "*";
    const methods = method === "ALL" ? Object.keys(handlers) : [method];
    const paths = checkOptionalParameter(path) || [path];
    for (const path2 of paths) for (const m of methods) {
      if (!tries[m].paths[path2]) this.#insertPath(m, path2);
      handlers[m].push([handler, path2]);
    }
  }
  match = match;
  buildAllMatchers() {
    const matchers = createNullObject();
    for (const method of Object.keys(this.#handlers)) matchers[method] = this.#buildMatcher(method);
    this.#handlers = this.#tries = void 0;
    return matchers;
  }
  #buildMatcher(method) {
    const handlers = this.#handlers[method];
    const trie = this.#tries[method];
    const staticMap = createNullObject();
    const handlerData = [];
    const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
    const own = createNullObject();
    const entries = handlers.map(([h2, p], i) => {
      (own[p] ??= []).push(i);
      return [h2, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
        map[key] = paramReplacementMap[varIndex];
        return map;
      }, createNullObject())];
    });
    const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
    for (const path in trie.paths) {
      const [index, , keys] = trie.paths[path];
      const indexes = [...own[path]];
      for (const p of wildcards) if (p !== path && covers(trie.paths[p][2], keys)) indexes.push(...own[p]);
      const data = indexes.sort((a2, b2) => a2 - b2).map((i) => entries[i]);
      if (index === -1) {
        const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
        staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
      } else handlerData[index] = data;
    }
    return [
      regexp,
      indexReplacementMap.map((i) => handlerData[i]),
      staticMap
    ];
  }
};

// node_modules/hono/dist/router/smart-router/router.js
var SmartRouter = class {
  static {
    __name(this, "SmartRouter");
  }
  name = "SmartRouter";
  #routers = [];
  #routes = [];
  constructor(init) {
    this.#routers = init.routers;
  }
  add(method, path, handler) {
    if (!this.#routes) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    this.#routes.push([
      method,
      path,
      handler
    ]);
  }
  match(method, path) {
    if (!this.#routes) throw new Error("Fatal error");
    const routers = this.#routers;
    const routes = this.#routes;
    const len = routers.length;
    let i = 0;
    let res;
    for (; i < len; i++) {
      const router = routers[i];
      try {
        for (let i2 = 0, len2 = routes.length; i2 < len2; i2++) router.add(...routes[i2]);
        res = router.match(method, path);
      } catch (e) {
        if (e instanceof UnsupportedPathError) continue;
        throw e;
      }
      this.match = router.match.bind(router);
      this.#routers = [router];
      this.#routes = void 0;
      break;
    }
    if (i === len) throw new Error("Fatal error");
    this.name = `SmartRouter + ${this.activeRouter.name}`;
    return res;
  }
  get activeRouter() {
    if (this.#routes || this.#routers.length !== 1) throw new Error("No active router has been determined yet.");
    return this.#routers[0];
  }
};

// node_modules/hono/dist/router/trie-router/node.js
var emptyParams = createNullObject();
var order = 0;
var Node3 = class Node4 {
  static {
    __name(this, "Node");
  }
  #methods = [];
  #children = createNullObject();
  #patterns = [];
  #pattern;
  #params = emptyParams;
  insert(method, path, handler) {
    let curNode = this;
    const parts = splitRoutingPath(path);
    const possibleKeys = /* @__PURE__ */ new Set();
    let i = 0;
    for (const p of parts) {
      const nextP = parts[++i];
      const pattern = getPattern(p, nextP) || (nextP === void 0 && p && p.indexOf("*") === p.length - 1 ? p : null);
      const isParam = Array.isArray(pattern);
      const key = isParam ? pattern[0] : pattern || p;
      const child = curNode.#children[key] ||= new Node4();
      if (pattern && !child.#pattern) {
        child.#pattern = pattern;
        curNode.#patterns.push(child);
      }
      curNode = child;
      if (isParam) possibleKeys.add(pattern[1]);
    }
    const methodMap = createNullObject();
    methodMap[method] = {
      handler,
      possibleKeys: [...possibleKeys],
      score: ++order
    };
    curNode.#methods.push(methodMap);
  }
  #pushHandlerSets(handlerSets, node, method, nodeParams, params) {
    for (let i = 0, len = node.#methods.length; i < len; i++) {
      const m = node.#methods[i];
      const handlerSet = m[method] || m["ALL"];
      if (handlerSet) {
        handlerSet.params = createNullObject();
        handlerSets.push(handlerSet);
        for (let i2 = 0, len2 = handlerSet.possibleKeys.length; i2 < len2; i2++) {
          const key = handlerSet.possibleKeys[i2];
          handlerSet.params[key] = params?.[key] && !i2 ? params[key] : nodeParams[key] ?? params?.[key];
        }
      }
    }
  }
  search(method, path) {
    const handlerSets = [];
    this.#params = emptyParams;
    let curNodes = [this];
    const parts = splitPath(path);
    const curNodesQueue = [];
    const len = parts.length;
    let partOffsets = null;
    for (let i = 0; i < len; i++) {
      const part = parts[i];
      const isLast = i === len - 1;
      const tempNodes = [];
      for (let j = 0, len2 = curNodes.length; j < len2; j++) {
        const node = curNodes[j];
        const nextNode = node.#children[part];
        if (nextNode) {
          nextNode.#params = node.#params;
          if (isLast) {
            if (nextNode.#children["*"]) this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
            this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
          } else tempNodes.push(nextNode);
        }
        for (const child of node.#patterns) {
          const pattern = child.#pattern;
          const params = node.#params === emptyParams ? {} : { ...node.#params };
          if (typeof pattern === "string") {
            if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
              this.#pushHandlerSets(handlerSets, child, method, node.#params);
              if (pattern === "*" && part !== "") {
                child.#params = params;
                tempNodes.push(child);
              }
            }
            continue;
          }
          const [, name, matcher] = pattern;
          if (!part && matcher === true) continue;
          if (matcher !== true) {
            if (!partOffsets) {
              partOffsets = [];
              let offset = path[0] === "/" ? 1 : 0;
              for (let p = 0; p < len; p++) {
                partOffsets[p] = offset;
                offset += parts[p].length + 1;
              }
            }
            const restPathString = path.slice(partOffsets[i]);
            const m = matcher.exec(restPathString);
            if (m) {
              if (!Object.hasOwn(params, name)) params[name] = m[0];
              this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
              if (m[0].length === restPathString.length && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
              for (const _ in child.#children) {
                child.#params = params;
                const componentCount = m[0].match(/\//g)?.length ?? 0;
                (curNodesQueue[componentCount] ||= []).push(child);
                break;
              }
              continue;
            }
          }
          if (matcher === true || matcher.test(part)) {
            if (!Object.hasOwn(params, name)) params[name] = part;
            if (isLast) {
              this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
              if (child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
            } else {
              child.#params = params;
              tempNodes.push(child);
            }
          }
        }
      }
      const shifted = curNodesQueue.shift();
      curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
    }
    if (handlerSets[1]) handlerSets.sort((a2, b2) => {
      return a2.score - b2.score;
    });
    return [handlerSets.map(({ handler, params }) => [handler, params])];
  }
};

// node_modules/hono/dist/router/trie-router/router.js
var TrieRouter = class {
  static {
    __name(this, "TrieRouter");
  }
  name = "TrieRouter";
  #node = new Node3();
  add(method, path, handler) {
    for (const result of checkOptionalParameter(path) || [path]) this.#node.insert(method, result, handler);
  }
  match(method, path) {
    return this.#node.search(method, path);
  }
};

// node_modules/hono/dist/hono.js
var Hono3 = class extends Hono {
  static {
    __name(this, "Hono");
  }
  /**
  * Creates an instance of the Hono class.
  *
  * @param options - Optional configuration options for the Hono instance.
  */
  constructor(options = {}) {
    super(options);
    this.router = options.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
  }
};

// node_modules/@neondatabase/serverless/index.mjs
var Ro = Object.create;
var Ie = Object.defineProperty;
var Lo = Object.getOwnPropertyDescriptor;
var Bo = Object.getOwnPropertyNames;
var Fo = Object.getPrototypeOf;
var Mo = Object.prototype.hasOwnProperty;
var ko = /* @__PURE__ */ __name((r, e, t) => e in r ? Ie(r, e, { enumerable: true, configurable: true, writable: true, value: t }) : r[e] = t, "ko");
var a = /* @__PURE__ */ __name((r, e) => Ie(r, "name", { value: e, configurable: true }), "a");
var K = /* @__PURE__ */ __name((r, e, t) => () => {
  if (t) throw t[0];
  try {
    return r && (e = r(r = 0)), e;
  } catch (n) {
    throw t = [n], n;
  }
}, "K");
var T = /* @__PURE__ */ __name((r, e) => () => {
  try {
    return e || r((e = { exports: {} }).exports, e), e.exports;
  } catch (t) {
    throw e = 0, t;
  }
}, "T");
var se = /* @__PURE__ */ __name((r, e) => {
  for (var t in e) Ie(r, t, { get: e[t], enumerable: true });
}, "se");
var Dn = /* @__PURE__ */ __name((r, e, t, n) => {
  if (e && typeof e == "object" || typeof e == "function") for (let i of Bo(e)) !Mo.call(r, i) && i !== t && Ie(r, i, { get: /* @__PURE__ */ __name(() => e[i], "get"), enumerable: !(n = Lo(e, i)) || n.enumerable });
  return r;
}, "Dn");
var we = /* @__PURE__ */ __name((r, e, t) => (t = r != null ? Ro(Fo(r)) : {}, Dn(e || !r || !r.__esModule ? Ie(t, "default", { value: r, enumerable: true }) : t, r)), "we");
var O = /* @__PURE__ */ __name((r) => Dn(Ie({}, "__esModule", { value: true }), r), "O");
var E = /* @__PURE__ */ __name((r, e, t) => ko(r, typeof e != "symbol" ? e + "" : e, t), "E");
var Nn = T((lt) => {
  "use strict";
  h();
  lt.byteLength = Uo;
  lt.toByteArray = Qo;
  lt.fromByteArray = Wo;
  var le = [], X = [], Oo = typeof Uint8Array < "u" ? Uint8Array : Array, qt = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (Ae = 0, Qn = qt.length; Ae < Qn; ++Ae) le[Ae] = qt[Ae], X[qt.charCodeAt(Ae)] = Ae;
  var Ae, Qn;
  X[45] = 62;
  X[95] = 63;
  function qn(r) {
    var e = r.length;
    if (e % 4 > 0) throw new Error("Invalid string. Length must be a multiple of 4");
    var t = r.indexOf("=");
    t === -1 && (t = e);
    var n = t === e ? 0 : 4 - t % 4;
    return [t, n];
  }
  __name(qn, "qn");
  a(qn, "getLens");
  function Uo(r) {
    var e = qn(r), t = e[0], n = e[1];
    return (t + n) * 3 / 4 - n;
  }
  __name(Uo, "Uo");
  a(Uo, "byteLength");
  function Do(r, e, t) {
    return (e + t) * 3 / 4 - t;
  }
  __name(Do, "Do");
  a(Do, "_byteLength");
  function Qo(r) {
    var e, t = qn(r), n = t[0], i = t[1], s = new Oo(Do(r, n, i)), o = 0, u = i > 0 ? n - 4 : n, c;
    for (c = 0; c < u; c += 4) e = X[r.charCodeAt(c)] << 18 | X[r.charCodeAt(c + 1)] << 12 | X[r.charCodeAt(c + 2)] << 6 | X[r.charCodeAt(
      c + 3
    )], s[o++] = e >> 16 & 255, s[o++] = e >> 8 & 255, s[o++] = e & 255;
    return i === 2 && (e = X[r.charCodeAt(c)] << 2 | X[r.charCodeAt(
      c + 1
    )] >> 4, s[o++] = e & 255), i === 1 && (e = X[r.charCodeAt(c)] << 10 | X[r.charCodeAt(c + 1)] << 4 | X[r.charCodeAt(c + 2)] >> 2, s[o++] = e >> 8 & 255, s[o++] = e & 255), s;
  }
  __name(Qo, "Qo");
  a(Qo, "toByteArray");
  function qo(r) {
    return le[r >> 18 & 63] + le[r >> 12 & 63] + le[r >> 6 & 63] + le[r & 63];
  }
  __name(qo, "qo");
  a(qo, "tripletToBase64");
  function No(r, e, t) {
    for (var n, i = [], s = e; s < t; s += 3) n = (r[s] << 16 & 16711680) + (r[s + 1] << 8 & 65280) + (r[s + 2] & 255), i.push(qo(n));
    return i.join("");
  }
  __name(No, "No");
  a(No, "encodeChunk");
  function Wo(r) {
    for (var e, t = r.length, n = t % 3, i = [], s = 16383, o = 0, u = t - n; o < u; o += s) i.push(No(r, o, o + s > u ? u : o + s));
    return n === 1 ? (e = r[t - 1], i.push(le[e >> 2] + le[e << 4 & 63] + "==")) : n === 2 && (e = (r[t - 2] << 8) + r[t - 1], i.push(le[e >> 10] + le[e >> 4 & 63] + le[e << 2 & 63] + "=")), i.join("");
  }
  __name(Wo, "Wo");
  a(Wo, "fromByteArray");
});
var Wn = T((Nt) => {
  h();
  Nt.read = function(r, e, t, n, i) {
    var s, o, u = i * 8 - n - 1, c = (1 << u) - 1, l = c >> 1, f = -7, m = t ? i - 1 : 0, g = t ? -1 : 1, w = r[e + m];
    for (m += g, s = w & (1 << -f) - 1, w >>= -f, f += u; f > 0; s = s * 256 + r[e + m], m += g, f -= 8) ;
    for (o = s & (1 << -f) - 1, s >>= -f, f += n; f > 0; o = o * 256 + r[e + m], m += g, f -= 8) ;
    if (s === 0) s = 1 - l;
    else {
      if (s === c) return o ? NaN : (w ? -1 : 1) * (1 / 0);
      o = o + Math.pow(2, n), s = s - l;
    }
    return (w ? -1 : 1) * o * Math.pow(2, s - n);
  };
  Nt.write = function(r, e, t, n, i, s) {
    var o, u, c, l = s * 8 - i - 1, f = (1 << l) - 1, m = f >> 1, g = i === 23 ? Math.pow(2, -24) - Math.pow(2, -77) : 0, w = n ? 0 : s - 1, S = n ? 1 : -1, k = e < 0 || e === 0 && 1 / e < 0 ? 1 : 0;
    for (e = Math.abs(e), isNaN(e) || e === 1 / 0 ? (u = isNaN(e) ? 1 : 0, o = f) : (o = Math.floor(Math.log(e) / Math.LN2), e * (c = Math.pow(2, -o)) < 1 && (o--, c *= 2), o + m >= 1 ? e += g / c : e += g * Math.pow(2, 1 - m), e * c >= 2 && (o++, c /= 2), o + m >= f ? (u = 0, o = f) : o + m >= 1 ? (u = (e * c - 1) * Math.pow(2, i), o = o + m) : (u = e * Math.pow(2, m - 1) * Math.pow(2, i), o = 0)); i >= 8; r[t + w] = u & 255, w += S, u /= 256, i -= 8) ;
    for (o = o << i | u, l += i; l > 0; r[t + w] = o & 255, w += S, o /= 256, l -= 8) ;
    r[t + w - S] |= k * 128;
  };
});
var si = T((Be) => {
  "use strict";
  h();
  var Wt = Nn(), Re = Wn(), Hn = typeof Symbol == "function" && typeof Symbol.for == "function" ? /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom") : null;
  Be.Buffer = p;
  Be.SlowBuffer = Vo;
  Be.INSPECT_MAX_BYTES = 50;
  var ft = 2147483647;
  Be.kMaxLength = ft;
  p.TYPED_ARRAY_SUPPORT = Ho();
  !p.TYPED_ARRAY_SUPPORT && typeof console < "u" && typeof console.error == "function" && console.error("This browser lacks typed array (Uint8Array) support which is required by `buffer` v5.x. Use `buffer` v4.x if you require old browser support.");
  function Ho() {
    try {
      let r = new Uint8Array(1), e = { foo: a(function() {
        return 42;
      }, "foo") };
      return Object.setPrototypeOf(e, Uint8Array.prototype), Object.setPrototypeOf(r, e), r.foo() === 42;
    } catch {
      return false;
    }
  }
  __name(Ho, "Ho");
  a(Ho, "typedArraySupport");
  Object.defineProperty(p.prototype, "parent", { enumerable: true, get: a(function() {
    if (p.isBuffer(this)) return this.buffer;
  }, "get") });
  Object.defineProperty(p.prototype, "offset", { enumerable: true, get: a(function() {
    if (p.isBuffer(
      this
    )) return this.byteOffset;
  }, "get") });
  function pe(r) {
    if (r > ft) throw new RangeError('The value "' + r + '" is invalid for option "size"');
    let e = new Uint8Array(r);
    return Object.setPrototypeOf(e, p.prototype), e;
  }
  __name(pe, "pe");
  a(pe, "createBuffer");
  function p(r, e, t) {
    if (typeof r == "number") {
      if (typeof e == "string") throw new TypeError(
        'The "string" argument must be of type string. Received type number'
      );
      return Gt(r);
    }
    return Kn(r, e, t);
  }
  __name(p, "p");
  a(p, "Buffer");
  p.poolSize = 8192;
  function Kn(r, e, t) {
    if (typeof r == "string") return $o(r, e);
    if (ArrayBuffer.isView(r)) return Go(r);
    if (r == null) throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof r);
    if (fe(r, ArrayBuffer) || r && fe(r.buffer, ArrayBuffer) || typeof SharedArrayBuffer < "u" && (fe(r, SharedArrayBuffer) || r && fe(
      r.buffer,
      SharedArrayBuffer
    ))) return jt(r, e, t);
    if (typeof r == "number") throw new TypeError('The "value" argument must not be of type number. Received type number');
    let n = r.valueOf && r.valueOf();
    if (n != null && n !== r) return p.from(n, e, t);
    let i = Ko(r);
    if (i) return i;
    if (typeof Symbol < "u" && Symbol.toPrimitive != null && typeof r[Symbol.toPrimitive] == "function") return p.from(r[Symbol.toPrimitive]("string"), e, t);
    throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof r);
  }
  __name(Kn, "Kn");
  a(Kn, "from");
  p.from = function(r, e, t) {
    return Kn(r, e, t);
  };
  Object.setPrototypeOf(
    p.prototype,
    Uint8Array.prototype
  );
  Object.setPrototypeOf(p, Uint8Array);
  function Vn(r) {
    if (typeof r != "number") throw new TypeError(
      '"size" argument must be of type number'
    );
    if (r < 0) throw new RangeError('The value "' + r + '" is invalid for option "size"');
  }
  __name(Vn, "Vn");
  a(Vn, "assertSize");
  function jo(r, e, t) {
    return Vn(r), r <= 0 ? pe(r) : e !== void 0 ? typeof t == "string" ? pe(r).fill(e, t) : pe(r).fill(e) : pe(r);
  }
  __name(jo, "jo");
  a(jo, "alloc");
  p.alloc = function(r, e, t) {
    return jo(r, e, t);
  };
  function Gt(r) {
    return Vn(r), pe(r < 0 ? 0 : Kt(r) | 0);
  }
  __name(Gt, "Gt");
  a(Gt, "allocUnsafe");
  p.allocUnsafe = function(r) {
    return Gt(
      r
    );
  };
  p.allocUnsafeSlow = function(r) {
    return Gt(r);
  };
  function $o(r, e) {
    if ((typeof e != "string" || e === "") && (e = "utf8"), !p.isEncoding(e)) throw new TypeError("Unknown encoding: " + e);
    let t = zn(r, e) | 0, n = pe(t), i = n.write(
      r,
      e
    );
    return i !== t && (n = n.slice(0, i)), n;
  }
  __name($o, "$o");
  a($o, "fromString");
  function Ht(r) {
    let e = r.length < 0 ? 0 : Kt(r.length) | 0, t = pe(e);
    for (let n = 0; n < e; n += 1) t[n] = r[n] & 255;
    return t;
  }
  __name(Ht, "Ht");
  a(Ht, "fromArrayLike");
  function Go(r) {
    if (fe(r, Uint8Array)) {
      let e = new Uint8Array(r);
      return jt(e.buffer, e.byteOffset, e.byteLength);
    }
    return Ht(r);
  }
  __name(Go, "Go");
  a(Go, "fromArrayView");
  function jt(r, e, t) {
    if (e < 0 || r.byteLength < e) throw new RangeError('"offset" is outside of buffer bounds');
    if (r.byteLength < e + (t || 0)) throw new RangeError('"length" is outside of buffer bounds');
    let n;
    return e === void 0 && t === void 0 ? n = new Uint8Array(r) : t === void 0 ? n = new Uint8Array(r, e) : n = new Uint8Array(
      r,
      e,
      t
    ), Object.setPrototypeOf(n, p.prototype), n;
  }
  __name(jt, "jt");
  a(jt, "fromArrayBuffer");
  function Ko(r) {
    if (p.isBuffer(r)) {
      let e = Kt(r.length) | 0, t = pe(e);
      return t.length === 0 || r.copy(t, 0, 0, e), t;
    }
    if (r.length !== void 0) return typeof r.length != "number" || zt(r.length) ? pe(0) : Ht(r);
    if (r.type === "Buffer" && Array.isArray(r.data)) return Ht(r.data);
  }
  __name(Ko, "Ko");
  a(Ko, "fromObject");
  function Kt(r) {
    if (r >= ft) throw new RangeError("Attempt to allocate Buffer larger than maximum size: 0x" + ft.toString(16) + " bytes");
    return r | 0;
  }
  __name(Kt, "Kt");
  a(Kt, "checked");
  function Vo(r) {
    return +r != r && (r = 0), p.alloc(+r);
  }
  __name(Vo, "Vo");
  a(Vo, "SlowBuffer");
  p.isBuffer = a(function(e) {
    return e != null && e._isBuffer === true && e !== p.prototype;
  }, "isBuffer");
  p.compare = a(function(e, t) {
    if (fe(e, Uint8Array) && (e = p.from(e, e.offset, e.byteLength)), fe(t, Uint8Array) && (t = p.from(t, t.offset, t.byteLength)), !p.isBuffer(e) || !p.isBuffer(t)) throw new TypeError(
      'The "buf1", "buf2" arguments must be one of type Buffer or Uint8Array'
    );
    if (e === t) return 0;
    let n = e.length, i = t.length;
    for (let s = 0, o = Math.min(n, i); s < o; ++s) if (e[s] !== t[s]) {
      n = e[s], i = t[s];
      break;
    }
    return n < i ? -1 : i < n ? 1 : 0;
  }, "compare");
  p.isEncoding = a(function(e) {
    switch (String(e).toLowerCase()) {
      case "hex":
      case "utf8":
      case "utf-8":
      case "ascii":
      case "latin1":
      case "binary":
      case "base64":
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return true;
      default:
        return false;
    }
  }, "isEncoding");
  p.concat = a(function(e, t) {
    if (!Array.isArray(e)) throw new TypeError(
      '"list" argument must be an Array of Buffers'
    );
    if (e.length === 0) return p.alloc(0);
    let n;
    if (t === void 0)
      for (t = 0, n = 0; n < e.length; ++n) t += e[n].length;
    let i = p.allocUnsafe(t), s = 0;
    for (n = 0; n < e.length; ++n) {
      let o = e[n];
      if (fe(o, Uint8Array)) s + o.length > i.length ? (p.isBuffer(o) || (o = p.from(o)), o.copy(i, s)) : Uint8Array.prototype.set.call(i, o, s);
      else if (p.isBuffer(o)) o.copy(i, s);
      else throw new TypeError('"list" argument must be an Array of Buffers');
      s += o.length;
    }
    return i;
  }, "concat");
  function zn(r, e) {
    if (p.isBuffer(r)) return r.length;
    if (ArrayBuffer.isView(r) || fe(r, ArrayBuffer)) return r.byteLength;
    if (typeof r != "string") throw new TypeError(
      'The "string" argument must be one of type string, Buffer, or ArrayBuffer. Received type ' + typeof r
    );
    let t = r.length, n = arguments.length > 2 && arguments[2] === true;
    if (!n && t === 0) return 0;
    let i = false;
    for (; ; ) switch (e) {
      case "ascii":
      case "latin1":
      case "binary":
        return t;
      case "utf8":
      case "utf-8":
        return $t(r).length;
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return t * 2;
      case "hex":
        return t >>> 1;
      case "base64":
        return ii(r).length;
      default:
        if (i) return n ? -1 : $t(r).length;
        e = ("" + e).toLowerCase(), i = true;
    }
  }
  __name(zn, "zn");
  a(zn, "byteLength");
  p.byteLength = zn;
  function zo(r, e, t) {
    let n = false;
    if ((e === void 0 || e < 0) && (e = 0), e > this.length || ((t === void 0 || t > this.length) && (t = this.length), t <= 0) || (t >>>= 0, e >>>= 0, t <= e)) return "";
    for (r || (r = "utf8"); ; ) switch (r) {
      case "hex":
        return sa(this, e, t);
      case "utf8":
      case "utf-8":
        return Zn(this, e, t);
      case "ascii":
        return na(this, e, t);
      case "latin1":
      case "binary":
        return ia(
          this,
          e,
          t
        );
      case "base64":
        return ta(this, e, t);
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return oa(
          this,
          e,
          t
        );
      default:
        if (n) throw new TypeError("Unknown encoding: " + r);
        r = (r + "").toLowerCase(), n = true;
    }
  }
  __name(zo, "zo");
  a(
    zo,
    "slowToString"
  );
  p.prototype._isBuffer = true;
  function Ce(r, e, t) {
    let n = r[e];
    r[e] = r[t], r[t] = n;
  }
  __name(Ce, "Ce");
  a(Ce, "swap");
  p.prototype.swap16 = a(function() {
    let e = this.length;
    if (e % 2 !== 0) throw new RangeError("Buffer size must be a multiple of 16-bits");
    for (let t = 0; t < e; t += 2) Ce(this, t, t + 1);
    return this;
  }, "swap16");
  p.prototype.swap32 = a(function() {
    let e = this.length;
    if (e % 4 !== 0) throw new RangeError("Buffer size must be a multiple of 32-bits");
    for (let t = 0; t < e; t += 4) Ce(this, t, t + 3), Ce(this, t + 1, t + 2);
    return this;
  }, "swap32");
  p.prototype.swap64 = a(
    function() {
      let e = this.length;
      if (e % 8 !== 0) throw new RangeError("Buffer size must be a multiple of 64-bits");
      for (let t = 0; t < e; t += 8) Ce(this, t, t + 7), Ce(this, t + 1, t + 6), Ce(this, t + 2, t + 5), Ce(this, t + 3, t + 4);
      return this;
    },
    "swap64"
  );
  p.prototype.toString = a(function() {
    let e = this.length;
    return e === 0 ? "" : arguments.length === 0 ? Zn(
      this,
      0,
      e
    ) : zo.apply(this, arguments);
  }, "toString");
  p.prototype.toLocaleString = p.prototype.toString;
  p.prototype.equals = a(function(e) {
    if (!p.isBuffer(e)) throw new TypeError("Argument must be a Buffer");
    return this === e ? true : p.compare(this, e) === 0;
  }, "equals");
  p.prototype.inspect = a(function() {
    let e = "", t = Be.INSPECT_MAX_BYTES;
    return e = this.toString("hex", 0, t).replace(/(.{2})/g, "$1 ").trim(), this.length > t && (e += " ... "), "<Buffer " + e + ">";
  }, "inspect");
  Hn && (p.prototype[Hn] = p.prototype.inspect);
  p.prototype.compare = a(function(e, t, n, i, s) {
    if (fe(e, Uint8Array) && (e = p.from(e, e.offset, e.byteLength)), !p.isBuffer(e)) throw new TypeError('The "target" argument must be one of type Buffer or Uint8Array. Received type ' + typeof e);
    if (t === void 0 && (t = 0), n === void 0 && (n = e ? e.length : 0), i === void 0 && (i = 0), s === void 0 && (s = this.length), t < 0 || n > e.length || i < 0 || s > this.length) throw new RangeError("out of range index");
    if (i >= s && t >= n) return 0;
    if (i >= s) return -1;
    if (t >= n) return 1;
    if (t >>>= 0, n >>>= 0, i >>>= 0, s >>>= 0, this === e) return 0;
    let o = s - i, u = n - t, c = Math.min(o, u), l = this.slice(
      i,
      s
    ), f = e.slice(t, n);
    for (let m = 0; m < c; ++m) if (l[m] !== f[m]) {
      o = l[m], u = f[m];
      break;
    }
    return o < u ? -1 : u < o ? 1 : 0;
  }, "compare");
  function Yn(r, e, t, n, i) {
    if (r.length === 0) return -1;
    if (typeof t == "string" ? (n = t, t = 0) : t > 2147483647 ? t = 2147483647 : t < -2147483648 && (t = -2147483648), t = +t, zt(t) && (t = i ? 0 : r.length - 1), t < 0 && (t = r.length + t), t >= r.length) {
      if (i) return -1;
      t = r.length - 1;
    } else if (t < 0) if (i) t = 0;
    else return -1;
    if (typeof e == "string" && (e = p.from(
      e,
      n
    )), p.isBuffer(e)) return e.length === 0 ? -1 : jn(r, e, t, n, i);
    if (typeof e == "number") return e = e & 255, typeof Uint8Array.prototype.indexOf == "function" ? i ? Uint8Array.prototype.indexOf.call(r, e, t) : Uint8Array.prototype.lastIndexOf.call(r, e, t) : jn(r, [e], t, n, i);
    throw new TypeError("val must be string, number or Buffer");
  }
  __name(Yn, "Yn");
  a(Yn, "bidirectionalIndexOf");
  function jn(r, e, t, n, i) {
    let s = 1, o = r.length, u = e.length;
    if (n !== void 0 && (n = String(n).toLowerCase(), n === "ucs2" || n === "ucs-2" || n === "utf16le" || n === "utf-16le")) {
      if (r.length < 2 || e.length < 2) return -1;
      s = 2, o /= 2, u /= 2, t /= 2;
    }
    function c(f, m) {
      return s === 1 ? f[m] : f.readUInt16BE(m * s);
    }
    __name(c, "c");
    a(c, "read");
    let l;
    if (i) {
      let f = -1;
      for (l = t; l < o; l++) if (c(r, l) === c(e, f === -1 ? 0 : l - f)) {
        if (f === -1 && (f = l), l - f + 1 === u) return f * s;
      } else f !== -1 && (l -= l - f), f = -1;
    } else for (t + u > o && (t = o - u), l = t; l >= 0; l--) {
      let f = true;
      for (let m = 0; m < u; m++) if (c(r, l + m) !== c(e, m)) {
        f = false;
        break;
      }
      if (f) return l;
    }
    return -1;
  }
  __name(jn, "jn");
  a(jn, "arrayIndexOf");
  p.prototype.includes = a(function(e, t, n) {
    return this.indexOf(
      e,
      t,
      n
    ) !== -1;
  }, "includes");
  p.prototype.indexOf = a(function(e, t, n) {
    return Yn(this, e, t, n, true);
  }, "indexOf");
  p.prototype.lastIndexOf = a(function(e, t, n) {
    return Yn(this, e, t, n, false);
  }, "lastIndexOf");
  function Yo(r, e, t, n) {
    t = Number(t) || 0;
    let i = r.length - t;
    n ? (n = Number(n), n > i && (n = i)) : n = i;
    let s = e.length;
    n > s / 2 && (n = s / 2);
    let o;
    for (o = 0; o < n; ++o) {
      let u = parseInt(e.substr(o * 2, 2), 16);
      if (zt(u)) return o;
      r[t + o] = u;
    }
    return o;
  }
  __name(Yo, "Yo");
  a(Yo, "hexWrite");
  function Zo(r, e, t, n) {
    return ht($t(e, r.length - t), r, t, n);
  }
  __name(Zo, "Zo");
  a(Zo, "utf8Write");
  function Jo(r, e, t, n) {
    return ht(la(e), r, t, n);
  }
  __name(Jo, "Jo");
  a(
    Jo,
    "asciiWrite"
  );
  function Xo(r, e, t, n) {
    return ht(ii(e), r, t, n);
  }
  __name(Xo, "Xo");
  a(Xo, "base64Write");
  function ea(r, e, t, n) {
    return ht(
      fa(e, r.length - t),
      r,
      t,
      n
    );
  }
  __name(ea, "ea");
  a(ea, "ucs2Write");
  p.prototype.write = a(function(e, t, n, i) {
    if (t === void 0) i = "utf8", n = this.length, t = 0;
    else if (n === void 0 && typeof t == "string") i = t, n = this.length, t = 0;
    else if (isFinite(t))
      t = t >>> 0, isFinite(n) ? (n = n >>> 0, i === void 0 && (i = "utf8")) : (i = n, n = void 0);
    else throw new Error("Buffer.write(string, encoding, offset[, length]) is no longer supported");
    let s = this.length - t;
    if ((n === void 0 || n > s) && (n = s), e.length > 0 && (n < 0 || t < 0) || t > this.length) throw new RangeError("Attempt to write outside buffer bounds");
    i || (i = "utf8");
    let o = false;
    for (; ; ) switch (i) {
      case "hex":
        return Yo(this, e, t, n);
      case "utf8":
      case "utf-8":
        return Zo(this, e, t, n);
      case "ascii":
      case "latin1":
      case "binary":
        return Jo(this, e, t, n);
      case "base64":
        return Xo(this, e, t, n);
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return ea(this, e, t, n);
      default:
        if (o) throw new TypeError("Unknown encoding: " + i);
        i = ("" + i).toLowerCase(), o = true;
    }
  }, "write");
  p.prototype.toJSON = a(function() {
    return { type: "Buffer", data: Array.prototype.slice.call(this._arr || this, 0) };
  }, "toJSON");
  function ta(r, e, t) {
    return e === 0 && t === r.length ? Wt.fromByteArray(r) : Wt.fromByteArray(r.slice(e, t));
  }
  __name(ta, "ta");
  a(ta, "base64Slice");
  function Zn(r, e, t) {
    t = Math.min(r.length, t);
    let n = [], i = e;
    for (; i < t; ) {
      let s = r[i], o = null, u = s > 239 ? 4 : s > 223 ? 3 : s > 191 ? 2 : 1;
      if (i + u <= t) {
        let c, l, f, m;
        switch (u) {
          case 1:
            s < 128 && (o = s);
            break;
          case 2:
            c = r[i + 1], (c & 192) === 128 && (m = (s & 31) << 6 | c & 63, m > 127 && (o = m));
            break;
          case 3:
            c = r[i + 1], l = r[i + 2], (c & 192) === 128 && (l & 192) === 128 && (m = (s & 15) << 12 | (c & 63) << 6 | l & 63, m > 2047 && (m < 55296 || m > 57343) && (o = m));
            break;
          case 4:
            c = r[i + 1], l = r[i + 2], f = r[i + 3], (c & 192) === 128 && (l & 192) === 128 && (f & 192) === 128 && (m = (s & 15) << 18 | (c & 63) << 12 | (l & 63) << 6 | f & 63, m > 65535 && m < 1114112 && (o = m));
        }
      }
      o === null ? (o = 65533, u = 1) : o > 65535 && (o -= 65536, n.push(o >>> 10 & 1023 | 55296), o = 56320 | o & 1023), n.push(o), i += u;
    }
    return ra(n);
  }
  __name(Zn, "Zn");
  a(Zn, "utf8Slice");
  var $n = 4096;
  function ra(r) {
    let e = r.length;
    if (e <= $n) return String.fromCharCode.apply(String, r);
    let t = "", n = 0;
    for (; n < e; ) t += String.fromCharCode.apply(String, r.slice(n, n += $n));
    return t;
  }
  __name(ra, "ra");
  a(ra, "decodeCodePointsArray");
  function na(r, e, t) {
    let n = "";
    t = Math.min(r.length, t);
    for (let i = e; i < t; ++i) n += String.fromCharCode(r[i] & 127);
    return n;
  }
  __name(na, "na");
  a(na, "asciiSlice");
  function ia(r, e, t) {
    let n = "";
    t = Math.min(r.length, t);
    for (let i = e; i < t; ++i) n += String.fromCharCode(r[i]);
    return n;
  }
  __name(ia, "ia");
  a(ia, "latin1Slice");
  function sa(r, e, t) {
    let n = r.length;
    (!e || e < 0) && (e = 0), (!t || t < 0 || t > n) && (t = n);
    let i = "";
    for (let s = e; s < t; ++s) i += ha[r[s]];
    return i;
  }
  __name(sa, "sa");
  a(sa, "hexSlice");
  function oa(r, e, t) {
    let n = r.slice(e, t), i = "";
    for (let s = 0; s < n.length - 1; s += 2) i += String.fromCharCode(n[s] + n[s + 1] * 256);
    return i;
  }
  __name(oa, "oa");
  a(oa, "utf16leSlice");
  p.prototype.slice = a(function(e, t) {
    let n = this.length;
    e = ~~e, t = t === void 0 ? n : ~~t, e < 0 ? (e += n, e < 0 && (e = 0)) : e > n && (e = n), t < 0 ? (t += n, t < 0 && (t = 0)) : t > n && (t = n), t < e && (t = e);
    let i = this.subarray(e, t);
    return Object.setPrototypeOf(i, p.prototype), i;
  }, "slice");
  function U(r, e, t) {
    if (r % 1 !== 0 || r < 0) throw new RangeError("offset is not uint");
    if (r + e > t) throw new RangeError("Trying to access beyond buffer length");
  }
  __name(U, "U");
  a(U, "checkOffset");
  p.prototype.readUintLE = p.prototype.readUIntLE = a(
    function(e, t, n) {
      e = e >>> 0, t = t >>> 0, n || U(e, t, this.length);
      let i = this[e], s = 1, o = 0;
      for (; ++o < t && (s *= 256); ) i += this[e + o] * s;
      return i;
    },
    "readUIntLE"
  );
  p.prototype.readUintBE = p.prototype.readUIntBE = a(function(e, t, n) {
    e = e >>> 0, t = t >>> 0, n || U(
      e,
      t,
      this.length
    );
    let i = this[e + --t], s = 1;
    for (; t > 0 && (s *= 256); ) i += this[e + --t] * s;
    return i;
  }, "readUIntBE");
  p.prototype.readUint8 = p.prototype.readUInt8 = a(
    function(e, t) {
      return e = e >>> 0, t || U(e, 1, this.length), this[e];
    },
    "readUInt8"
  );
  p.prototype.readUint16LE = p.prototype.readUInt16LE = a(function(e, t) {
    return e = e >>> 0, t || U(
      e,
      2,
      this.length
    ), this[e] | this[e + 1] << 8;
  }, "readUInt16LE");
  p.prototype.readUint16BE = p.prototype.readUInt16BE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 2, this.length), this[e] << 8 | this[e + 1];
  }, "readUInt16BE");
  p.prototype.readUint32LE = p.prototype.readUInt32LE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), (this[e] | this[e + 1] << 8 | this[e + 2] << 16) + this[e + 3] * 16777216;
  }, "readUInt32LE");
  p.prototype.readUint32BE = p.prototype.readUInt32BE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), this[e] * 16777216 + (this[e + 1] << 16 | this[e + 2] << 8 | this[e + 3]);
  }, "readUInt32BE");
  p.prototype.readBigUInt64LE = be(a(function(e) {
    e = e >>> 0, Le(e, "offset");
    let t = this[e], n = this[e + 7];
    (t === void 0 || n === void 0) && We(e, this.length - 8);
    let i = t + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + this[++e] * 2 ** 24, s = this[++e] + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + n * 2 ** 24;
    return BigInt(i) + (BigInt(s) << BigInt(32));
  }, "readBigUInt64LE"));
  p.prototype.readBigUInt64BE = be(a(function(e) {
    e = e >>> 0, Le(e, "offset");
    let t = this[e], n = this[e + 7];
    (t === void 0 || n === void 0) && We(e, this.length - 8);
    let i = t * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + this[++e], s = this[++e] * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + n;
    return (BigInt(i) << BigInt(
      32
    )) + BigInt(s);
  }, "readBigUInt64BE"));
  p.prototype.readIntLE = a(function(e, t, n) {
    e = e >>> 0, t = t >>> 0, n || U(
      e,
      t,
      this.length
    );
    let i = this[e], s = 1, o = 0;
    for (; ++o < t && (s *= 256); ) i += this[e + o] * s;
    return s *= 128, i >= s && (i -= Math.pow(2, 8 * t)), i;
  }, "readIntLE");
  p.prototype.readIntBE = a(function(e, t, n) {
    e = e >>> 0, t = t >>> 0, n || U(e, t, this.length);
    let i = t, s = 1, o = this[e + --i];
    for (; i > 0 && (s *= 256); ) o += this[e + --i] * s;
    return s *= 128, o >= s && (o -= Math.pow(2, 8 * t)), o;
  }, "readIntBE");
  p.prototype.readInt8 = a(function(e, t) {
    return e = e >>> 0, t || U(e, 1, this.length), this[e] & 128 ? (255 - this[e] + 1) * -1 : this[e];
  }, "readInt8");
  p.prototype.readInt16LE = a(function(e, t) {
    e = e >>> 0, t || U(
      e,
      2,
      this.length
    );
    let n = this[e] | this[e + 1] << 8;
    return n & 32768 ? n | 4294901760 : n;
  }, "readInt16LE");
  p.prototype.readInt16BE = a(function(e, t) {
    e = e >>> 0, t || U(e, 2, this.length);
    let n = this[e + 1] | this[e] << 8;
    return n & 32768 ? n | 4294901760 : n;
  }, "readInt16BE");
  p.prototype.readInt32LE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), this[e] | this[e + 1] << 8 | this[e + 2] << 16 | this[e + 3] << 24;
  }, "readInt32LE");
  p.prototype.readInt32BE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), this[e] << 24 | this[e + 1] << 16 | this[e + 2] << 8 | this[e + 3];
  }, "readInt32BE");
  p.prototype.readBigInt64LE = be(a(function(e) {
    e = e >>> 0, Le(e, "offset");
    let t = this[e], n = this[e + 7];
    (t === void 0 || n === void 0) && We(e, this.length - 8);
    let i = this[e + 4] + this[e + 5] * 2 ** 8 + this[e + 6] * 2 ** 16 + (n << 24);
    return (BigInt(i) << BigInt(
      32
    )) + BigInt(t + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + this[++e] * 2 ** 24);
  }, "readBigInt64LE"));
  p.prototype.readBigInt64BE = be(a(function(e) {
    e = e >>> 0, Le(e, "offset");
    let t = this[e], n = this[e + 7];
    (t === void 0 || n === void 0) && We(e, this.length - 8);
    let i = (t << 24) + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + this[++e];
    return (BigInt(i) << BigInt(32)) + BigInt(
      this[++e] * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + n
    );
  }, "readBigInt64BE"));
  p.prototype.readFloatLE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), Re.read(this, e, true, 23, 4);
  }, "readFloatLE");
  p.prototype.readFloatBE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), Re.read(this, e, false, 23, 4);
  }, "readFloatBE");
  p.prototype.readDoubleLE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 8, this.length), Re.read(this, e, true, 52, 8);
  }, "readDoubleLE");
  p.prototype.readDoubleBE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 8, this.length), Re.read(
      this,
      e,
      false,
      52,
      8
    );
  }, "readDoubleBE");
  function V(r, e, t, n, i, s) {
    if (!p.isBuffer(r)) throw new TypeError('"buffer" argument must be a Buffer instance');
    if (e > i || e < s) throw new RangeError('"value" argument is out of bounds');
    if (t + n > r.length) throw new RangeError("Index out of range");
  }
  __name(V, "V");
  a(V, "checkInt");
  p.prototype.writeUintLE = p.prototype.writeUIntLE = a(function(e, t, n, i) {
    if (e = +e, t = t >>> 0, n = n >>> 0, !i) {
      let u = Math.pow(2, 8 * n) - 1;
      V(
        this,
        e,
        t,
        n,
        u,
        0
      );
    }
    let s = 1, o = 0;
    for (this[t] = e & 255; ++o < n && (s *= 256); ) this[t + o] = e / s & 255;
    return t + n;
  }, "writeUIntLE");
  p.prototype.writeUintBE = p.prototype.writeUIntBE = a(function(e, t, n, i) {
    if (e = +e, t = t >>> 0, n = n >>> 0, !i) {
      let u = Math.pow(2, 8 * n) - 1;
      V(this, e, t, n, u, 0);
    }
    let s = n - 1, o = 1;
    for (this[t + s] = e & 255; --s >= 0 && (o *= 256); ) this[t + s] = e / o & 255;
    return t + n;
  }, "writeUIntBE");
  p.prototype.writeUint8 = p.prototype.writeUInt8 = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 1, 255, 0), this[t] = e & 255, t + 1;
  }, "writeUInt8");
  p.prototype.writeUint16LE = p.prototype.writeUInt16LE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 2, 65535, 0), this[t] = e & 255, this[t + 1] = e >>> 8, t + 2;
  }, "writeUInt16LE");
  p.prototype.writeUint16BE = p.prototype.writeUInt16BE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 2, 65535, 0), this[t] = e >>> 8, this[t + 1] = e & 255, t + 2;
  }, "writeUInt16BE");
  p.prototype.writeUint32LE = p.prototype.writeUInt32LE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(
      this,
      e,
      t,
      4,
      4294967295,
      0
    ), this[t + 3] = e >>> 24, this[t + 2] = e >>> 16, this[t + 1] = e >>> 8, this[t] = e & 255, t + 4;
  }, "writeUInt32LE");
  p.prototype.writeUint32BE = p.prototype.writeUInt32BE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(
      this,
      e,
      t,
      4,
      4294967295,
      0
    ), this[t] = e >>> 24, this[t + 1] = e >>> 16, this[t + 2] = e >>> 8, this[t + 3] = e & 255, t + 4;
  }, "writeUInt32BE");
  function Jn(r, e, t, n, i) {
    ni(e, n, i, r, t, 7);
    let s = Number(e & BigInt(4294967295));
    r[t++] = s, s = s >> 8, r[t++] = s, s = s >> 8, r[t++] = s, s = s >> 8, r[t++] = s;
    let o = Number(e >> BigInt(32) & BigInt(4294967295));
    return r[t++] = o, o = o >> 8, r[t++] = o, o = o >> 8, r[t++] = o, o = o >> 8, r[t++] = o, t;
  }
  __name(Jn, "Jn");
  a(Jn, "wrtBigUInt64LE");
  function Xn(r, e, t, n, i) {
    ni(e, n, i, r, t, 7);
    let s = Number(e & BigInt(4294967295));
    r[t + 7] = s, s = s >> 8, r[t + 6] = s, s = s >> 8, r[t + 5] = s, s = s >> 8, r[t + 4] = s;
    let o = Number(e >> BigInt(32) & BigInt(4294967295));
    return r[t + 3] = o, o = o >> 8, r[t + 2] = o, o = o >> 8, r[t + 1] = o, o = o >> 8, r[t] = o, t + 8;
  }
  __name(Xn, "Xn");
  a(Xn, "wrtBigUInt64BE");
  p.prototype.writeBigUInt64LE = be(a(function(e, t = 0) {
    return Jn(this, e, t, BigInt(0), BigInt("0xffffffffffffffff"));
  }, "writeBigUInt64LE"));
  p.prototype.writeBigUInt64BE = be(a(function(e, t = 0) {
    return Xn(this, e, t, BigInt(0), BigInt(
      "0xffffffffffffffff"
    ));
  }, "writeBigUInt64BE"));
  p.prototype.writeIntLE = a(function(e, t, n, i) {
    if (e = +e, t = t >>> 0, !i) {
      let c = Math.pow(2, 8 * n - 1);
      V(this, e, t, n, c - 1, -c);
    }
    let s = 0, o = 1, u = 0;
    for (this[t] = e & 255; ++s < n && (o *= 256); )
      e < 0 && u === 0 && this[t + s - 1] !== 0 && (u = 1), this[t + s] = (e / o >> 0) - u & 255;
    return t + n;
  }, "writeIntLE");
  p.prototype.writeIntBE = a(function(e, t, n, i) {
    if (e = +e, t = t >>> 0, !i) {
      let c = Math.pow(2, 8 * n - 1);
      V(this, e, t, n, c - 1, -c);
    }
    let s = n - 1, o = 1, u = 0;
    for (this[t + s] = e & 255; --s >= 0 && (o *= 256); ) e < 0 && u === 0 && this[t + s + 1] !== 0 && (u = 1), this[t + s] = (e / o >> 0) - u & 255;
    return t + n;
  }, "writeIntBE");
  p.prototype.writeInt8 = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 1, 127, -128), e < 0 && (e = 255 + e + 1), this[t] = e & 255, t + 1;
  }, "writeInt8");
  p.prototype.writeInt16LE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 2, 32767, -32768), this[t] = e & 255, this[t + 1] = e >>> 8, t + 2;
  }, "writeInt16LE");
  p.prototype.writeInt16BE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 2, 32767, -32768), this[t] = e >>> 8, this[t + 1] = e & 255, t + 2;
  }, "writeInt16BE");
  p.prototype.writeInt32LE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(
      this,
      e,
      t,
      4,
      2147483647,
      -2147483648
    ), this[t] = e & 255, this[t + 1] = e >>> 8, this[t + 2] = e >>> 16, this[t + 3] = e >>> 24, t + 4;
  }, "writeInt32LE");
  p.prototype.writeInt32BE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(
      this,
      e,
      t,
      4,
      2147483647,
      -2147483648
    ), e < 0 && (e = 4294967295 + e + 1), this[t] = e >>> 24, this[t + 1] = e >>> 16, this[t + 2] = e >>> 8, this[t + 3] = e & 255, t + 4;
  }, "writeInt32BE");
  p.prototype.writeBigInt64LE = be(a(function(e, t = 0) {
    return Jn(this, e, t, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
  }, "writeBigInt64LE"));
  p.prototype.writeBigInt64BE = be(
    a(function(e, t = 0) {
      return Xn(this, e, t, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
    }, "writeBigInt64BE")
  );
  function ei(r, e, t, n, i, s) {
    if (t + n > r.length) throw new RangeError("Index out of range");
    if (t < 0) throw new RangeError("Index out of range");
  }
  __name(ei, "ei");
  a(ei, "checkIEEE754");
  function ti(r, e, t, n, i) {
    return e = +e, t = t >>> 0, i || ei(r, e, t, 4, 34028234663852886e22, -34028234663852886e22), Re.write(r, e, t, n, 23, 4), t + 4;
  }
  __name(ti, "ti");
  a(
    ti,
    "writeFloat"
  );
  p.prototype.writeFloatLE = a(function(e, t, n) {
    return ti(this, e, t, true, n);
  }, "writeFloatLE");
  p.prototype.writeFloatBE = a(function(e, t, n) {
    return ti(this, e, t, false, n);
  }, "writeFloatBE");
  function ri(r, e, t, n, i) {
    return e = +e, t = t >>> 0, i || ei(r, e, t, 8, 17976931348623157e292, -17976931348623157e292), Re.write(
      r,
      e,
      t,
      n,
      52,
      8
    ), t + 8;
  }
  __name(ri, "ri");
  a(ri, "writeDouble");
  p.prototype.writeDoubleLE = a(function(e, t, n) {
    return ri(this, e, t, true, n);
  }, "writeDoubleLE");
  p.prototype.writeDoubleBE = a(function(e, t, n) {
    return ri(this, e, t, false, n);
  }, "writeDoubleBE");
  p.prototype.copy = a(function(e, t, n, i) {
    if (!p.isBuffer(e)) throw new TypeError("argument should be a Buffer");
    if (n || (n = 0), !i && i !== 0 && (i = this.length), t >= e.length && (t = e.length), t || (t = 0), i > 0 && i < n && (i = n), i === n || e.length === 0 || this.length === 0) return 0;
    if (t < 0) throw new RangeError("targetStart out of bounds");
    if (n < 0 || n >= this.length) throw new RangeError("Index out of range");
    if (i < 0) throw new RangeError("sourceEnd out of bounds");
    i > this.length && (i = this.length), e.length - t < i - n && (i = e.length - t + n);
    let s = i - n;
    return this === e && typeof Uint8Array.prototype.copyWithin == "function" ? this.copyWithin(t, n, i) : Uint8Array.prototype.set.call(e, this.subarray(n, i), t), s;
  }, "copy");
  p.prototype.fill = a(function(e, t, n, i) {
    if (typeof e == "string") {
      if (typeof t == "string" ? (i = t, t = 0, n = this.length) : typeof n == "string" && (i = n, n = this.length), i !== void 0 && typeof i != "string") throw new TypeError("encoding must be a string");
      if (typeof i == "string" && !p.isEncoding(i)) throw new TypeError(
        "Unknown encoding: " + i
      );
      if (e.length === 1) {
        let o = e.charCodeAt(0);
        (i === "utf8" && o < 128 || i === "latin1") && (e = o);
      }
    } else typeof e == "number" ? e = e & 255 : typeof e == "boolean" && (e = Number(e));
    if (t < 0 || this.length < t || this.length < n) throw new RangeError("Out of range index");
    if (n <= t) return this;
    t = t >>> 0, n = n === void 0 ? this.length : n >>> 0, e || (e = 0);
    let s;
    if (typeof e == "number") for (s = t; s < n; ++s) this[s] = e;
    else {
      let o = p.isBuffer(e) ? e : p.from(
        e,
        i
      ), u = o.length;
      if (u === 0) throw new TypeError('The value "' + e + '" is invalid for argument "value"');
      for (s = 0; s < n - t; ++s) this[s + t] = o[s % u];
    }
    return this;
  }, "fill");
  var Pe = {};
  function Vt(r, e, t) {
    var n;
    Pe[r] = (n = class extends t {
      static {
        __name(this, "n");
      }
      constructor() {
        super(), Object.defineProperty(this, "message", { value: e.apply(this, arguments), writable: true, configurable: true }), this.name = `${this.name} [${r}]`, this.stack, delete this.name;
      }
      get code() {
        return r;
      }
      set code(s) {
        Object.defineProperty(
          this,
          "code",
          { configurable: true, enumerable: true, value: s, writable: true }
        );
      }
      toString() {
        return `${this.name} [${r}]: ${this.message}`;
      }
    }, a(n, "NodeError"), n);
  }
  __name(Vt, "Vt");
  a(Vt, "E");
  Vt("ERR_BUFFER_OUT_OF_BOUNDS", function(r) {
    return r ? `${r} is outside of buffer bounds` : "Attempt to access memory outside buffer bounds";
  }, RangeError);
  Vt(
    "ERR_INVALID_ARG_TYPE",
    function(r, e) {
      return `The "${r}" argument must be of type number. Received type ${typeof e}`;
    },
    TypeError
  );
  Vt("ERR_OUT_OF_RANGE", function(r, e, t) {
    let n = `The value of "${r}" is out of range.`, i = t;
    return Number.isInteger(t) && Math.abs(t) > 2 ** 32 ? i = Gn(String(t)) : typeof t == "bigint" && (i = String(
      t
    ), (t > BigInt(2) ** BigInt(32) || t < -(BigInt(2) ** BigInt(32))) && (i = Gn(i)), i += "n"), n += ` It must be ${e}. Received ${i}`, n;
  }, RangeError);
  function Gn(r) {
    let e = "", t = r.length, n = r[0] === "-" ? 1 : 0;
    for (; t >= n + 4; t -= 3) e = `_${r.slice(t - 3, t)}${e}`;
    return `${r.slice(0, t)}${e}`;
  }
  __name(Gn, "Gn");
  a(Gn, "addNumericalSeparator");
  function aa(r, e, t) {
    Le(e, "offset"), (r[e] === void 0 || r[e + t] === void 0) && We(e, r.length - (t + 1));
  }
  __name(aa, "aa");
  a(aa, "checkBounds");
  function ni(r, e, t, n, i, s) {
    if (r > t || r < e) {
      let o = typeof e == "bigint" ? "n" : "", u;
      throw s > 3 ? e === 0 || e === BigInt(0) ? u = `>= 0${o} and < 2${o} ** ${(s + 1) * 8}${o}` : u = `>= -(2${o} ** ${(s + 1) * 8 - 1}${o}) and < 2 ** ${(s + 1) * 8 - 1}${o}` : u = `>= ${e}${o} and <= ${t}${o}`, new Pe.ERR_OUT_OF_RANGE("value", u, r);
    }
    aa(n, i, s);
  }
  __name(ni, "ni");
  a(ni, "checkIntBI");
  function Le(r, e) {
    if (typeof r != "number") throw new Pe.ERR_INVALID_ARG_TYPE(e, "number", r);
  }
  __name(Le, "Le");
  a(Le, "validateNumber");
  function We(r, e, t) {
    throw Math.floor(r) !== r ? (Le(r, t), new Pe.ERR_OUT_OF_RANGE(t || "offset", "an integer", r)) : e < 0 ? new Pe.ERR_BUFFER_OUT_OF_BOUNDS() : new Pe.ERR_OUT_OF_RANGE(t || "offset", `>= ${t ? 1 : 0} and <= ${e}`, r);
  }
  __name(We, "We");
  a(We, "boundsError");
  var ua = /[^+/0-9A-Za-z-_]/g;
  function ca(r) {
    if (r = r.split("=")[0], r = r.trim().replace(ua, ""), r.length < 2) return "";
    for (; r.length % 4 !== 0; ) r = r + "=";
    return r;
  }
  __name(ca, "ca");
  a(ca, "base64clean");
  function $t(r, e) {
    e = e || 1 / 0;
    let t, n = r.length, i = null, s = [];
    for (let o = 0; o < n; ++o) {
      if (t = r.charCodeAt(o), t > 55295 && t < 57344) {
        if (!i) {
          if (t > 56319) {
            (e -= 3) > -1 && s.push(239, 191, 189);
            continue;
          } else if (o + 1 === n) {
            (e -= 3) > -1 && s.push(239, 191, 189);
            continue;
          }
          i = t;
          continue;
        }
        if (t < 56320) {
          (e -= 3) > -1 && s.push(239, 191, 189), i = t;
          continue;
        }
        t = (i - 55296 << 10 | t - 56320) + 65536;
      } else i && (e -= 3) > -1 && s.push(239, 191, 189);
      if (i = null, t < 128) {
        if ((e -= 1) < 0) break;
        s.push(t);
      } else if (t < 2048) {
        if ((e -= 2) < 0) break;
        s.push(t >> 6 | 192, t & 63 | 128);
      } else if (t < 65536) {
        if ((e -= 3) < 0) break;
        s.push(t >> 12 | 224, t >> 6 & 63 | 128, t & 63 | 128);
      } else if (t < 1114112) {
        if ((e -= 4) < 0) break;
        s.push(t >> 18 | 240, t >> 12 & 63 | 128, t >> 6 & 63 | 128, t & 63 | 128);
      } else throw new Error("Invalid code point");
    }
    return s;
  }
  __name($t, "$t");
  a($t, "utf8ToBytes");
  function la(r) {
    let e = [];
    for (let t = 0; t < r.length; ++t) e.push(r.charCodeAt(t) & 255);
    return e;
  }
  __name(la, "la");
  a(
    la,
    "asciiToBytes"
  );
  function fa(r, e) {
    let t, n, i, s = [];
    for (let o = 0; o < r.length && !((e -= 2) < 0); ++o) t = r.charCodeAt(
      o
    ), n = t >> 8, i = t % 256, s.push(i), s.push(n);
    return s;
  }
  __name(fa, "fa");
  a(fa, "utf16leToBytes");
  function ii(r) {
    return Wt.toByteArray(
      ca(r)
    );
  }
  __name(ii, "ii");
  a(ii, "base64ToBytes");
  function ht(r, e, t, n) {
    let i;
    for (i = 0; i < n && !(i + t >= e.length || i >= r.length); ++i)
      e[i + t] = r[i];
    return i;
  }
  __name(ht, "ht");
  a(ht, "blitBuffer");
  function fe(r, e) {
    return r instanceof e || r != null && r.constructor != null && r.constructor.name != null && r.constructor.name === e.name;
  }
  __name(fe, "fe");
  a(fe, "isInstance");
  function zt(r) {
    return r !== r;
  }
  __name(zt, "zt");
  a(zt, "numberIsNaN");
  var ha = (function() {
    let r = "0123456789abcdef", e = new Array(256);
    for (let t = 0; t < 16; ++t) {
      let n = t * 16;
      for (let i = 0; i < 16; ++i) e[n + i] = r[t] + r[i];
    }
    return e;
  })();
  function be(r) {
    return typeof BigInt > "u" ? pa : r;
  }
  __name(be, "be");
  a(be, "defineBigIntMethod");
  function pa() {
    throw new Error("BigInt not supported");
  }
  __name(pa, "pa");
  a(pa, "BufferBigIntNotDefined");
});
var b;
var x;
var v;
var d;
var y;
var h = K(() => {
  "use strict";
  b = globalThis, x = globalThis.setImmediate ?? ((r) => setTimeout(r, 0)), v = globalThis.clearImmediate ?? ((r) => clearTimeout(r)), d = typeof globalThis.Buffer == "function" && typeof globalThis.Buffer.allocUnsafe == "function" ? globalThis.Buffer : si().Buffer, y = globalThis.process ?? {};
  y.env ?? (y.env = {});
  try {
    y.nextTick(() => {
    });
  } catch {
    let e = Promise.resolve();
    y.nextTick = e.then.bind(e);
  }
});
var ve = T((Af, Xt) => {
  "use strict";
  h();
  var Fe = typeof Reflect == "object" ? Reflect : null, yi = Fe && typeof Fe.apply == "function" ? Fe.apply : a(function(e, t, n) {
    return Function.prototype.apply.call(e, t, n);
  }, "ReflectApply"), bt;
  Fe && typeof Fe.ownKeys == "function" ? bt = Fe.ownKeys : Object.getOwnPropertySymbols ? bt = a(function(e) {
    return Object.getOwnPropertyNames(e).concat(Object.getOwnPropertySymbols(e));
  }, "ReflectOwnKeys") : bt = a(function(e) {
    return Object.getOwnPropertyNames(e);
  }, "ReflectOwnKeys");
  function Pa(r) {
    console && console.warn && console.warn(r);
  }
  __name(Pa, "Pa");
  a(
    Pa,
    "ProcessEmitWarning"
  );
  var gi = Number.isNaN || a(function(e) {
    return e !== e;
  }, "NumberIsNaN");
  function P() {
    P.init.call(this);
  }
  __name(P, "P");
  a(P, "EventEmitter");
  Xt.exports = P;
  Xt.exports.once = Fa;
  P.EventEmitter = P;
  P.prototype._events = void 0;
  P.prototype._eventsCount = 0;
  P.prototype._maxListeners = void 0;
  var mi = 10;
  function xt(r) {
    if (typeof r != "function") throw new TypeError('The "listener" argument must be of type Function. Received type ' + typeof r);
  }
  __name(xt, "xt");
  a(xt, "checkListener");
  Object.defineProperty(P, "defaultMaxListeners", { enumerable: true, get: a(function() {
    return mi;
  }, "get"), set: a(
    function(r) {
      if (typeof r != "number" || r < 0 || gi(r)) throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received ' + r + ".");
      mi = r;
    },
    "set"
  ) });
  P.init = function() {
    (this._events === void 0 || this._events === Object.getPrototypeOf(this)._events) && (this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0), this._maxListeners = this._maxListeners || void 0;
  };
  P.prototype.setMaxListeners = a(function(e) {
    if (typeof e != "number" || e < 0 || gi(e)) throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received ' + e + ".");
    return this._maxListeners = e, this;
  }, "setMaxListeners");
  function wi(r) {
    return r._maxListeners === void 0 ? P.defaultMaxListeners : r._maxListeners;
  }
  __name(wi, "wi");
  a(wi, "_getMaxListeners");
  P.prototype.getMaxListeners = a(function() {
    return wi(this);
  }, "getMaxListeners");
  P.prototype.emit = a(function(e) {
    for (var t = [], n = 1; n < arguments.length; n++) t.push(arguments[n]);
    var i = e === "error", s = this._events;
    if (s !== void 0) i = i && s.error === void 0;
    else if (!i) return false;
    if (i) {
      var o;
      if (t.length > 0 && (o = t[0]), o instanceof Error) throw o;
      var u = new Error("Unhandled error." + (o ? " (" + o.message + ")" : ""));
      throw u.context = o, u;
    }
    var c = s[e];
    if (c === void 0) return false;
    if (typeof c == "function") yi(c, this, t);
    else for (var l = c.length, f = Ei(c, l), n = 0; n < l; ++n) yi(f[n], this, t);
    return true;
  }, "emit");
  function bi(r, e, t, n) {
    var i, s, o;
    if (xt(
      t
    ), s = r._events, s === void 0 ? (s = r._events = /* @__PURE__ */ Object.create(null), r._eventsCount = 0) : (s.newListener !== void 0 && (r.emit("newListener", e, t.listener ? t.listener : t), s = r._events), o = s[e]), o === void 0) o = s[e] = t, ++r._eventsCount;
    else if (typeof o == "function" ? o = s[e] = n ? [t, o] : [o, t] : n ? o.unshift(t) : o.push(t), i = wi(r), i > 0 && o.length > i && !o.warned) {
      o.warned = true;
      var u = new Error("Possible EventEmitter memory leak detected. " + o.length + " " + String(e) + " listeners added. Use emitter.setMaxListeners() to increase limit");
      u.name = "MaxListenersExceededWarning", u.emitter = r, u.type = e, u.count = o.length, Pa(u);
    }
    return r;
  }
  __name(bi, "bi");
  a(bi, "_addListener");
  P.prototype.addListener = a(function(e, t) {
    return bi(this, e, t, false);
  }, "addListener");
  P.prototype.on = P.prototype.addListener;
  P.prototype.prependListener = a(function(e, t) {
    return bi(this, e, t, true);
  }, "prependListener");
  function Ra() {
    if (!this.fired) return this.target.removeListener(this.type, this.wrapFn), this.fired = true, arguments.length === 0 ? this.listener.call(this.target) : this.listener.apply(this.target, arguments);
  }
  __name(Ra, "Ra");
  a(Ra, "onceWrapper");
  function xi(r, e, t) {
    var n = {
      fired: false,
      wrapFn: void 0,
      target: r,
      type: e,
      listener: t
    }, i = Ra.bind(n);
    return i.listener = t, n.wrapFn = i, i;
  }
  __name(xi, "xi");
  a(xi, "_onceWrap");
  P.prototype.once = a(function(e, t) {
    return xt(t), this.on(e, xi(this, e, t)), this;
  }, "once");
  P.prototype.prependOnceListener = a(function(e, t) {
    return xt(t), this.prependListener(e, xi(this, e, t)), this;
  }, "prependOnceListener");
  P.prototype.removeListener = a(function(e, t) {
    var n, i, s, o, u;
    if (xt(t), i = this._events, i === void 0) return this;
    if (n = i[e], n === void 0) return this;
    if (n === t || n.listener === t) --this._eventsCount === 0 ? this._events = /* @__PURE__ */ Object.create(null) : (delete i[e], i.removeListener && this.emit("removeListener", e, n.listener || t));
    else if (typeof n != "function") {
      for (s = -1, o = n.length - 1; o >= 0; o--) if (n[o] === t || n[o].listener === t) {
        u = n[o].listener, s = o;
        break;
      }
      if (s < 0) return this;
      s === 0 ? n.shift() : La(n, s), n.length === 1 && (i[e] = n[0]), i.removeListener !== void 0 && this.emit("removeListener", e, u || t);
    }
    return this;
  }, "removeListener");
  P.prototype.off = P.prototype.removeListener;
  P.prototype.removeAllListeners = a(function(e) {
    var t, n, i;
    if (n = this._events, n === void 0) return this;
    if (n.removeListener === void 0) return arguments.length === 0 ? (this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0) : n[e] !== void 0 && (--this._eventsCount === 0 ? this._events = /* @__PURE__ */ Object.create(null) : delete n[e]), this;
    if (arguments.length === 0) {
      var s = Object.keys(n), o;
      for (i = 0; i < s.length; ++i) o = s[i], o !== "removeListener" && this.removeAllListeners(
        o
      );
      return this.removeAllListeners("removeListener"), this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0, this;
    }
    if (t = n[e], typeof t == "function") this.removeListener(e, t);
    else if (t !== void 0) for (i = t.length - 1; i >= 0; i--) this.removeListener(e, t[i]);
    return this;
  }, "removeAllListeners");
  function vi(r, e, t) {
    var n = r._events;
    if (n === void 0) return [];
    var i = n[e];
    return i === void 0 ? [] : typeof i == "function" ? t ? [i.listener || i] : [i] : t ? Ba(i) : Ei(i, i.length);
  }
  __name(vi, "vi");
  a(vi, "_listeners");
  P.prototype.listeners = a(function(e) {
    return vi(this, e, true);
  }, "listeners");
  P.prototype.rawListeners = a(function(e) {
    return vi(this, e, false);
  }, "rawListeners");
  P.listenerCount = function(r, e) {
    return typeof r.listenerCount == "function" ? r.listenerCount(e) : Si.call(r, e);
  };
  P.prototype.listenerCount = Si;
  function Si(r) {
    var e = this._events;
    if (e !== void 0) {
      var t = e[r];
      if (typeof t == "function")
        return 1;
      if (t !== void 0) return t.length;
    }
    return 0;
  }
  __name(Si, "Si");
  a(Si, "listenerCount");
  P.prototype.eventNames = a(function() {
    return this._eventsCount > 0 ? bt(this._events) : [];
  }, "eventNames");
  function Ei(r, e) {
    for (var t = new Array(e), n = 0; n < e; ++n) t[n] = r[n];
    return t;
  }
  __name(Ei, "Ei");
  a(Ei, "arrayClone");
  function La(r, e) {
    for (; e + 1 < r.length; e++) r[e] = r[e + 1];
    r.pop();
  }
  __name(La, "La");
  a(La, "spliceOne");
  function Ba(r) {
    for (var e = new Array(r.length), t = 0; t < e.length; ++t) e[t] = r[t].listener || r[t];
    return e;
  }
  __name(Ba, "Ba");
  a(Ba, "unwrapListeners");
  function Fa(r, e) {
    return new Promise(function(t, n) {
      function i(o) {
        r.removeListener(e, s), n(o);
      }
      __name(i, "i");
      a(i, "errorListener");
      function s() {
        typeof r.removeListener == "function" && r.removeListener("error", i), t([].slice.call(arguments));
      }
      __name(s, "s");
      a(s, "resolver"), Ai(r, e, s, { once: true }), e !== "error" && Ma(r, i, { once: true });
    });
  }
  __name(Fa, "Fa");
  a(Fa, "once");
  function Ma(r, e, t) {
    typeof r.on == "function" && Ai(r, "error", e, t);
  }
  __name(Ma, "Ma");
  a(
    Ma,
    "addErrorHandlerIfEventEmitter"
  );
  function Ai(r, e, t, n) {
    if (typeof r.on == "function") n.once ? r.once(e, t) : r.on(e, t);
    else if (typeof r.addEventListener == "function") r.addEventListener(e, a(/* @__PURE__ */ __name(function i(s) {
      n.once && r.removeEventListener(e, i), t(s);
    }, "i"), "wrapListener"));
    else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type ' + typeof r);
  }
  __name(Ai, "Ai");
  a(Ai, "eventTargetAgnosticAddListener");
});
var Ti = {};
se(Ti, { Socket: /* @__PURE__ */ __name(() => de, "Socket"), isIP: /* @__PURE__ */ __name(() => ka, "isIP") });
function ka(r) {
  return 0;
}
__name(ka, "ka");
var _i;
var Ci;
var A;
var de;
var Ge = K(() => {
  "use strict";
  h();
  _i = we(ve(), 1);
  a(ka, "isIP");
  Ci = /^[^.]+\./, A = class A2 extends _i.EventEmitter {
    static {
      __name(this, "A");
    }
    constructor() {
      super(...arguments);
      E(this, "opts", {});
      E(this, "connecting", false);
      E(this, "pending", true);
      E(
        this,
        "writable",
        true
      );
      E(this, "encrypted", false);
      E(this, "authorized", false);
      E(this, "destroyed", false);
      E(this, "ws", null);
      E(this, "writeBuffer");
      E(this, "tlsState", 0);
      E(this, "tlsRead");
      E(this, "tlsWrite");
    }
    static get poolQueryViaFetch() {
      return A2.opts.poolQueryViaFetch ?? A2.defaults.poolQueryViaFetch;
    }
    static set poolQueryViaFetch(t) {
      A2.opts.poolQueryViaFetch = t;
    }
    static get fetchEndpoint() {
      return A2.opts.fetchEndpoint ?? A2.defaults.fetchEndpoint;
    }
    static set fetchEndpoint(t) {
      A2.opts.fetchEndpoint = t;
    }
    static get fetchConnectionCache() {
      return true;
    }
    static set fetchConnectionCache(t) {
      console.warn("The `fetchConnectionCache` option is deprecated (now always `true`)");
    }
    static get fetchFunction() {
      return A2.opts.fetchFunction ?? A2.defaults.fetchFunction;
    }
    static set fetchFunction(t) {
      A2.opts.fetchFunction = t;
    }
    static get webSocketConstructor() {
      return A2.opts.webSocketConstructor ?? A2.defaults.webSocketConstructor;
    }
    static set webSocketConstructor(t) {
      A2.opts.webSocketConstructor = t;
    }
    get webSocketConstructor() {
      return this.opts.webSocketConstructor ?? A2.webSocketConstructor;
    }
    set webSocketConstructor(t) {
      this.opts.webSocketConstructor = t;
    }
    static get wsProxy() {
      return A2.opts.wsProxy ?? A2.defaults.wsProxy;
    }
    static set wsProxy(t) {
      A2.opts.wsProxy = t;
    }
    get wsProxy() {
      return this.opts.wsProxy ?? A2.wsProxy;
    }
    set wsProxy(t) {
      this.opts.wsProxy = t;
    }
    static get coalesceWrites() {
      return A2.opts.coalesceWrites ?? A2.defaults.coalesceWrites;
    }
    static set coalesceWrites(t) {
      A2.opts.coalesceWrites = t;
    }
    get coalesceWrites() {
      return this.opts.coalesceWrites ?? A2.coalesceWrites;
    }
    set coalesceWrites(t) {
      this.opts.coalesceWrites = t;
    }
    static get useSecureWebSocket() {
      return A2.opts.useSecureWebSocket ?? A2.defaults.useSecureWebSocket;
    }
    static set useSecureWebSocket(t) {
      A2.opts.useSecureWebSocket = t;
    }
    get useSecureWebSocket() {
      return this.opts.useSecureWebSocket ?? A2.useSecureWebSocket;
    }
    set useSecureWebSocket(t) {
      this.opts.useSecureWebSocket = t;
    }
    static get forceDisablePgSSL() {
      return A2.opts.forceDisablePgSSL ?? A2.defaults.forceDisablePgSSL;
    }
    static set forceDisablePgSSL(t) {
      A2.opts.forceDisablePgSSL = t;
    }
    get forceDisablePgSSL() {
      return this.opts.forceDisablePgSSL ?? A2.forceDisablePgSSL;
    }
    set forceDisablePgSSL(t) {
      this.opts.forceDisablePgSSL = t;
    }
    static get disableSNI() {
      return A2.opts.disableSNI ?? A2.defaults.disableSNI;
    }
    static set disableSNI(t) {
      A2.opts.disableSNI = t;
    }
    get disableSNI() {
      return this.opts.disableSNI ?? A2.disableSNI;
    }
    set disableSNI(t) {
      this.opts.disableSNI = t;
    }
    static get disableWarningInBrowsers() {
      return A2.opts.disableWarningInBrowsers ?? A2.defaults.disableWarningInBrowsers;
    }
    static set disableWarningInBrowsers(t) {
      A2.opts.disableWarningInBrowsers = t;
    }
    get disableWarningInBrowsers() {
      return this.opts.disableWarningInBrowsers ?? A2.disableWarningInBrowsers;
    }
    set disableWarningInBrowsers(t) {
      this.opts.disableWarningInBrowsers = t;
    }
    static get pipelineConnect() {
      return A2.opts.pipelineConnect ?? A2.defaults.pipelineConnect;
    }
    static set pipelineConnect(t) {
      A2.opts.pipelineConnect = t;
    }
    get pipelineConnect() {
      return this.opts.pipelineConnect ?? A2.pipelineConnect;
    }
    set pipelineConnect(t) {
      this.opts.pipelineConnect = t;
    }
    static get subtls() {
      return A2.opts.subtls ?? A2.defaults.subtls;
    }
    static set subtls(t) {
      A2.opts.subtls = t;
    }
    get subtls() {
      return this.opts.subtls ?? A2.subtls;
    }
    set subtls(t) {
      this.opts.subtls = t;
    }
    static get pipelineTLS() {
      return A2.opts.pipelineTLS ?? A2.defaults.pipelineTLS;
    }
    static set pipelineTLS(t) {
      A2.opts.pipelineTLS = t;
    }
    get pipelineTLS() {
      return this.opts.pipelineTLS ?? A2.pipelineTLS;
    }
    set pipelineTLS(t) {
      this.opts.pipelineTLS = t;
    }
    static get rootCerts() {
      return A2.opts.rootCerts ?? A2.defaults.rootCerts;
    }
    static set rootCerts(t) {
      A2.opts.rootCerts = t;
    }
    get rootCerts() {
      return this.opts.rootCerts ?? A2.rootCerts;
    }
    set rootCerts(t) {
      this.opts.rootCerts = t;
    }
    wsProxyAddrForHost(t, n) {
      let i = this.wsProxy;
      if (i === void 0) throw new Error("No WebSocket proxy is configured. Please see https://github.com/neondatabase/serverless/blob/main/CONFIG.md#wsproxy-string--host-string-port-number--string--string");
      return typeof i == "function" ? i(t, n) : `${i}?address=${t}:${n}`;
    }
    setNoDelay() {
      return this;
    }
    setKeepAlive() {
      return this;
    }
    ref() {
      return this;
    }
    unref() {
      return this;
    }
    connect(t, n, i) {
      this.connecting = true, i && this.once("connect", i);
      let s = a(() => {
        this.connecting = false, this.pending = false, this.emit("connect"), this.emit("ready");
      }, "handleWebSocketOpen"), o = a((c, l = false) => {
        c.binaryType = "arraybuffer", c.addEventListener("error", (f) => {
          this.emit("error", f), this.emit("close");
        }), c.addEventListener("message", (f) => {
          if (this.tlsState === 0) {
            let m = d.from(f.data);
            this.emit("data", m);
          }
        }), c.addEventListener("close", () => {
          this.destroyed = true, this.emit("close");
        }), l ? s() : c.addEventListener("open", s);
      }, "configureWebSocket"), u;
      try {
        u = this.wsProxyAddrForHost(n, typeof t == "string" ? parseInt(t, 10) : t);
      } catch (c) {
        this.emit("error", c), this.emit("close");
        return;
      }
      try {
        let l = (this.useSecureWebSocket ? "wss:" : "ws:") + "//" + u;
        if (this.webSocketConstructor !== void 0) this.ws = new this.webSocketConstructor(l), o(this.ws);
        else try {
          this.ws = new WebSocket(l), o(this.ws);
        } catch {
          this.ws = new __unstable_WebSocket(l), o(
            this.ws
          );
        }
      } catch (c) {
        let f = (this.useSecureWebSocket ? "https:" : "http:") + "//" + u;
        fetch(f, { headers: { Upgrade: "websocket" } }).then((m) => {
          if (this.ws = m.webSocket, this.ws == null) throw c;
          this.ws.accept(), o(this.ws, true);
        }).catch((m) => {
          this.emit("error", new Error(`All attempts to open a WebSocket to connect to the database failed. Please refer to https://github.com/neondatabase/serverless/blob/main/CONFIG.md#websocketconstructor-typeof-websocket--undefined. Details: ${m}`)), this.emit("close");
        });
      }
    }
    async startTls(t) {
      if (this.subtls === void 0) throw new Error("For Postgres SSL connections, you must set `neonConfig.subtls` to the subtls library. See https://github.com/neondatabase/serverless/blob/main/CONFIG.md for more information.");
      this.tlsState = 1;
      let n = await this.subtls.TrustedCert.databaseFromPEM(this.rootCerts), i = new this.subtls.WebSocketReadQueue(this.ws), s = i.read.bind(i), o = this.rawWrite.bind(this), { read: u, write: c } = await this.subtls.startTls(t, n, s, o, { useSNI: !this.disableSNI, expectPreData: this.pipelineTLS ? new Uint8Array([83]) : void 0 });
      this.tlsRead = u, this.tlsWrite = c, this.tlsState = 2, this.encrypted = true, this.authorized = true, this.emit(
        "secureConnection",
        this
      ), this.tlsReadLoop().catch((l) => {
        this.destroyed || (this.destroyed = true, this.emit("error", l), this.ws?.close());
      });
    }
    async tlsReadLoop() {
      for (; ; ) {
        let t = await this.tlsRead();
        if (t === void 0) break;
        {
          let n = d.from(t);
          this.emit("data", n);
        }
      }
    }
    rawWrite(t) {
      if (!this.coalesceWrites) {
        this.ws && this.ws.send(t);
        return;
      }
      if (this.writeBuffer === void 0) this.writeBuffer = t, setTimeout(() => {
        this.ws && this.ws.send(this.writeBuffer), this.writeBuffer = void 0;
      }, 0);
      else {
        let n = new Uint8Array(this.writeBuffer.length + t.length);
        n.set(this.writeBuffer), n.set(t, this.writeBuffer.length), this.writeBuffer = n;
      }
    }
    write(t, n = "utf8", i = (s) => {
    }) {
      return t.length === 0 ? (i(), true) : (typeof t == "string" && (t = d.from(t, n)), this.tlsState === 0 ? (this.rawWrite(t), i()) : this.tlsState === 1 ? this.once("secureConnection", () => {
        this.write(t, n, i);
      }) : (this.tlsWrite(t), i()), true);
    }
    end(t = d.alloc(0), n = "utf8", i = () => {
    }) {
      return this.write(t, n, () => {
        this.ws?.close(), i();
      }), this;
    }
    destroy() {
      return this.destroyed = true, this.end();
    }
  };
  a(A, "Socket"), E(A, "defaults", {
    poolQueryViaFetch: false,
    fetchEndpoint: a((t, n, i) => {
      let s;
      return i?.jwtAuth ? s = t.replace(Ci, "apiauth.") : s = t.replace(Ci, "api."), "https://" + s + "/sql";
    }, "fetchEndpoint"),
    fetchConnectionCache: true,
    fetchFunction: void 0,
    webSocketConstructor: void 0,
    wsProxy: a((t) => t + "/v2", "wsProxy"),
    useSecureWebSocket: true,
    forceDisablePgSSL: true,
    coalesceWrites: true,
    pipelineConnect: "password",
    subtls: void 0,
    rootCerts: "",
    pipelineTLS: false,
    disableSNI: false,
    disableWarningInBrowsers: false
  }), E(A, "opts", {});
  de = A;
});
var tr = T((Ii) => {
  "use strict";
  h();
  Ii.parse = function(r, e) {
    return new er(r, e).parse();
  };
  var St = class St2 {
    static {
      __name(this, "St");
    }
    constructor(e, t) {
      this.source = e, this.transform = t || Oa, this.position = 0, this.entries = [], this.recorded = [], this.dimension = 0;
    }
    isEof() {
      return this.position >= this.source.length;
    }
    nextCharacter() {
      var e = this.source[this.position++];
      return e === "\\" ? { value: this.source[this.position++], escaped: true } : { value: e, escaped: false };
    }
    record(e) {
      this.recorded.push(
        e
      );
    }
    newEntry(e) {
      var t;
      (this.recorded.length > 0 || e) && (t = this.recorded.join(""), t === "NULL" && !e && (t = null), t !== null && (t = this.transform(t)), this.entries.push(t), this.recorded = []);
    }
    consumeDimensions() {
      if (this.source[0] === "[") for (; !this.isEof(); ) {
        var e = this.nextCharacter();
        if (e.value === "=") break;
      }
    }
    parse(e) {
      var t, n, i;
      for (this.consumeDimensions(); !this.isEof(); ) if (t = this.nextCharacter(), t.value === "{" && !i) this.dimension++, this.dimension > 1 && (n = new St2(this.source.substr(this.position - 1), this.transform), this.entries.push(n.parse(
        true
      )), this.position += n.position - 2);
      else if (t.value === "}" && !i) {
        if (this.dimension--, !this.dimension && (this.newEntry(), e)) return this.entries;
      } else t.value === '"' && !t.escaped ? (i && this.newEntry(true), i = !i) : t.value === "," && !i ? this.newEntry() : this.record(t.value);
      if (this.dimension !== 0) throw new Error("array dimension not balanced");
      return this.entries;
    }
  };
  a(St, "ArrayParser");
  var er = St;
  function Oa(r) {
    return r;
  }
  __name(Oa, "Oa");
  a(Oa, "identity");
});
var rr = T((Mf, Pi) => {
  h();
  var Ua = tr();
  Pi.exports = { create: a(function(r, e) {
    return { parse: a(function() {
      return Ua.parse(r, e);
    }, "parse") };
  }, "create") };
});
var Bi = T((Uf, Li) => {
  "use strict";
  h();
  var Da = /(\d{1,})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})(\.\d{1,})?.*?( BC)?$/, Qa = /^(\d{1,})-(\d{2})-(\d{2})( BC)?$/, qa = /([Z+-])(\d{2})?:?(\d{2})?:?(\d{2})?/, Na = /^-?infinity$/;
  Li.exports = a(function(e) {
    if (Na.test(e)) return Number(e.replace("i", "I"));
    var t = Da.exec(e);
    if (!t) return Wa(
      e
    ) || null;
    var n = !!t[8], i = parseInt(t[1], 10);
    n && (i = Ri(i));
    var s = parseInt(t[2], 10) - 1, o = t[3], u = parseInt(
      t[4],
      10
    ), c = parseInt(t[5], 10), l = parseInt(t[6], 10), f = t[7];
    f = f ? 1e3 * parseFloat(f) : 0;
    var m, g = Ha(e);
    return g != null ? (m = new Date(Date.UTC(i, s, o, u, c, l, f)), nr(i) && m.setUTCFullYear(i), g !== 0 && m.setTime(m.getTime() - g)) : (m = new Date(i, s, o, u, c, l, f), nr(i) && m.setFullYear(i)), m;
  }, "parseDate");
  function Wa(r) {
    var e = Qa.exec(r);
    if (e) {
      var t = parseInt(e[1], 10), n = !!e[4];
      n && (t = Ri(t));
      var i = parseInt(e[2], 10) - 1, s = e[3], o = new Date(t, i, s);
      return nr(
        t
      ) && o.setFullYear(t), o;
    }
  }
  __name(Wa, "Wa");
  a(Wa, "getDate");
  function Ha(r) {
    if (r.endsWith("+00")) return 0;
    var e = qa.exec(r.split(" ")[1]);
    if (e) {
      var t = e[1];
      if (t === "Z") return 0;
      var n = t === "-" ? -1 : 1, i = parseInt(e[2], 10) * 3600 + parseInt(
        e[3] || 0,
        10
      ) * 60 + parseInt(e[4] || 0, 10);
      return i * n * 1e3;
    }
  }
  __name(Ha, "Ha");
  a(Ha, "timeZoneOffset");
  function Ri(r) {
    return -(r - 1);
  }
  __name(Ri, "Ri");
  a(Ri, "bcYearToNegativeYear");
  function nr(r) {
    return r >= 0 && r < 100;
  }
  __name(nr, "nr");
  a(nr, "is0To99");
});
var Mi = T((qf, Fi) => {
  h();
  Fi.exports = $a;
  var ja = Object.prototype.hasOwnProperty;
  function $a(r) {
    for (var e = 1; e < arguments.length; e++) {
      var t = arguments[e];
      for (var n in t) ja.call(t, n) && (r[n] = t[n]);
    }
    return r;
  }
  __name($a, "$a");
  a($a, "extend");
});
var Ui = T((Hf, Oi) => {
  "use strict";
  h();
  var Ga = Mi();
  Oi.exports = Me;
  function Me(r) {
    if (!(this instanceof Me))
      return new Me(r);
    Ga(this, iu(r));
  }
  __name(Me, "Me");
  a(Me, "PostgresInterval");
  var Ka = [
    "seconds",
    "minutes",
    "hours",
    "days",
    "months",
    "years"
  ];
  Me.prototype.toPostgres = function() {
    var r = Ka.filter(this.hasOwnProperty, this);
    return this.milliseconds && r.indexOf("seconds") < 0 && r.push("seconds"), r.length === 0 ? "0" : r.map(function(e) {
      var t = this[e] || 0;
      return e === "seconds" && this.milliseconds && (t = (t + this.milliseconds / 1e3).toFixed(6).replace(
        /\.?0+$/,
        ""
      )), t + " " + e;
    }, this).join(" ");
  };
  var Va = { years: "Y", months: "M", days: "D", hours: "H", minutes: "M", seconds: "S" }, za = ["years", "months", "days"], Ya = ["hours", "minutes", "seconds"];
  Me.prototype.toISOString = Me.prototype.toISO = function() {
    var r = za.map(t, this).join(""), e = Ya.map(t, this).join("");
    return "P" + r + "T" + e;
    function t(n) {
      var i = this[n] || 0;
      return n === "seconds" && this.milliseconds && (i = (i + this.milliseconds / 1e3).toFixed(6).replace(
        /0+$/,
        ""
      )), i + Va[n];
    }
    __name(t, "t");
  };
  var ir = "([+-]?\\d+)", Za = ir + "\\s+years?", Ja = ir + "\\s+mons?", Xa = ir + "\\s+days?", eu = "([+-])?([\\d]*):(\\d\\d):(\\d\\d)\\.?(\\d{1,6})?", tu = new RegExp([Za, Ja, Xa, eu].map(function(r) {
    return "(" + r + ")?";
  }).join("\\s*")), ki = { years: 2, months: 4, days: 6, hours: 9, minutes: 10, seconds: 11, milliseconds: 12 }, ru = ["hours", "minutes", "seconds", "milliseconds"];
  function nu(r) {
    var e = r + "000000".slice(r.length);
    return parseInt(
      e,
      10
    ) / 1e3;
  }
  __name(nu, "nu");
  a(nu, "parseMilliseconds");
  function iu(r) {
    if (!r) return {};
    var e = tu.exec(r), t = e[8] === "-";
    return Object.keys(ki).reduce(function(n, i) {
      var s = ki[i], o = e[s];
      return !o || (o = i === "milliseconds" ? nu(o) : parseInt(o, 10), !o) || (t && ~ru.indexOf(i) && (o *= -1), n[i] = o), n;
    }, {});
  }
  __name(iu, "iu");
  a(iu, "parse");
});
var qi = T((Gf, Qi) => {
  "use strict";
  h();
  var Di = d.from || d;
  Qi.exports = a(function(e) {
    if (/^\\x/.test(e)) return Di(
      e.substr(2),
      "hex"
    );
    for (var t = "", n = 0; n < e.length; ) if (e[n] !== "\\") t += e[n], ++n;
    else if (/[0-7]{3}/.test(e.substr(n + 1, 3))) t += String.fromCharCode(parseInt(e.substr(n + 1, 3), 8)), n += 4;
    else {
      for (var i = 1; n + i < e.length && e[n + i] === "\\"; ) i++;
      for (var s = 0; s < Math.floor(i / 2); ++s) t += "\\";
      n += Math.floor(i / 2) * 2;
    }
    return Di(t, "binary");
  }, "parseBytea");
});
var Ki = T((zf, Gi) => {
  h();
  var Ke = tr(), Ve = rr(), Et = Bi(), Wi = Ui(), Hi = qi();
  function At(r) {
    return a(function(t) {
      return t === null ? t : r(t);
    }, "nullAllowed");
  }
  __name(At, "At");
  a(At, "allowNull");
  function ji(r) {
    return r === null ? r : r === "TRUE" || r === "t" || r === "true" || r === "y" || r === "yes" || r === "on" || r === "1";
  }
  __name(ji, "ji");
  a(ji, "parseBool");
  function su(r) {
    return r ? Ke.parse(r, ji) : null;
  }
  __name(su, "su");
  a(su, "parseBoolArray");
  function ou(r) {
    return parseInt(r, 10);
  }
  __name(ou, "ou");
  a(ou, "parseBaseTenInt");
  function sr(r) {
    return r ? Ke.parse(r, At(ou)) : null;
  }
  __name(sr, "sr");
  a(sr, "parseIntegerArray");
  function au(r) {
    return r ? Ke.parse(r, At(function(e) {
      return $i(e).trim();
    })) : null;
  }
  __name(au, "au");
  a(au, "parseBigIntegerArray");
  var uu = a(function(r) {
    if (!r) return null;
    var e = Ve.create(r, function(t) {
      return t !== null && (t = cr(t)), t;
    });
    return e.parse();
  }, "parsePointArray"), or = a(function(r) {
    if (!r) return null;
    var e = Ve.create(r, function(t) {
      return t !== null && (t = parseFloat(t)), t;
    });
    return e.parse();
  }, "parseFloatArray"), ee = a(function(r) {
    if (!r) return null;
    var e = Ve.create(r);
    return e.parse();
  }, "parseStringArray"), ar = a(function(r) {
    if (!r) return null;
    var e = Ve.create(
      r,
      function(t) {
        return t !== null && (t = Et(t)), t;
      }
    );
    return e.parse();
  }, "parseDateArray"), cu = a(function(r) {
    if (!r)
      return null;
    var e = Ve.create(r, function(t) {
      return t !== null && (t = Wi(t)), t;
    });
    return e.parse();
  }, "parseIntervalArray"), lu = a(function(r) {
    return r ? Ke.parse(r, At(Hi)) : null;
  }, "parseByteAArray"), ur = a(function(r) {
    return parseInt(r, 10);
  }, "parseInteger"), $i = a(function(r) {
    var e = String(r);
    return /^\d+$/.test(e) ? e : r;
  }, "parseBigInteger"), Ni = a(function(r) {
    return r ? Ke.parse(r, At(JSON.parse)) : null;
  }, "parseJsonArray"), cr = a(
    function(r) {
      return r[0] !== "(" ? null : (r = r.substring(1, r.length - 1).split(","), { x: parseFloat(r[0]), y: parseFloat(
        r[1]
      ) });
    },
    "parsePoint"
  ), fu = a(function(r) {
    if (r[0] !== "<" && r[1] !== "(") return null;
    for (var e = "(", t = "", n = false, i = 2; i < r.length - 1; i++) {
      if (n || (e += r[i]), r[i] === ")") {
        n = true;
        continue;
      } else if (!n) continue;
      r[i] !== "," && (t += r[i]);
    }
    var s = cr(e);
    return s.radius = parseFloat(t), s;
  }, "parseCircle"), hu = a(function(r) {
    r(20, $i), r(21, ur), r(23, ur), r(26, ur), r(700, parseFloat), r(701, parseFloat), r(16, ji), r(1082, Et), r(1114, Et), r(1184, Et), r(
      600,
      cr
    ), r(651, ee), r(718, fu), r(1e3, su), r(1001, lu), r(1005, sr), r(1007, sr), r(1028, sr), r(1016, au), r(1017, uu), r(1021, or), r(1022, or), r(1231, or), r(1014, ee), r(1015, ee), r(1008, ee), r(1009, ee), r(1040, ee), r(1041, ee), r(
      1115,
      ar
    ), r(1182, ar), r(1185, ar), r(1186, Wi), r(1187, cu), r(17, Hi), r(114, JSON.parse.bind(JSON)), r(3802, JSON.parse.bind(JSON)), r(199, Ni), r(3807, Ni), r(3907, ee), r(2951, ee), r(791, ee), r(1183, ee), r(1270, ee);
  }, "init");
  Gi.exports = { init: hu };
});
var zi = T((Jf, Vi) => {
  "use strict";
  h();
  var z = 1e6;
  function pu(r) {
    var e = r.readInt32BE(0), t = r.readUInt32BE(
      4
    ), n = "";
    e < 0 && (e = ~e + (t === 0), t = ~t + 1 >>> 0, n = "-");
    var i = "", s, o, u, c, l, f;
    {
      if (s = e % z, e = e / z >>> 0, o = 4294967296 * s + t, t = o / z >>> 0, u = "" + (o - z * t), t === 0 && e === 0) return n + u + i;
      for (c = "", l = 6 - u.length, f = 0; f < l; f++) c += "0";
      i = c + u + i;
    }
    {
      if (s = e % z, e = e / z >>> 0, o = 4294967296 * s + t, t = o / z >>> 0, u = "" + (o - z * t), t === 0 && e === 0) return n + u + i;
      for (c = "", l = 6 - u.length, f = 0; f < l; f++) c += "0";
      i = c + u + i;
    }
    {
      if (s = e % z, e = e / z >>> 0, o = 4294967296 * s + t, t = o / z >>> 0, u = "" + (o - z * t), t === 0 && e === 0) return n + u + i;
      for (c = "", l = 6 - u.length, f = 0; f < l; f++) c += "0";
      i = c + u + i;
    }
    return s = e % z, o = 4294967296 * s + t, u = "" + o % z, n + u + i;
  }
  __name(pu, "pu");
  a(pu, "readInt8");
  Vi.exports = pu;
});
var es = T((th, Xi) => {
  h();
  var du = zi(), B = a(function(r, e, t, n, i) {
    t = t || 0, n = n || false, i = i || function(w, S, k) {
      return w * Math.pow(2, k) + S;
    };
    var s = t >> 3, o = a(function(w) {
      return n ? ~w & 255 : w;
    }, "inv"), u = 255, c = 8 - t % 8;
    e < c && (u = 255 << 8 - e & 255, c = e), t && (u = u >> t % 8);
    var l = 0;
    t % 8 + e >= 8 && (l = i(0, o(r[s]) & u, c));
    for (var f = e + t >> 3, m = s + 1; m < f; m++) l = i(l, o(
      r[m]
    ), 8);
    var g = (e + t) % 8;
    return g > 0 && (l = i(l, o(r[f]) >> 8 - g, g)), l;
  }, "parseBits"), Ji = a(function(r, e, t) {
    var n = Math.pow(2, t - 1) - 1, i = B(r, 1), s = B(r, t, 1);
    if (s === 0) return 0;
    var o = 1, u = a(function(l, f, m) {
      l === 0 && (l = 1);
      for (var g = 1; g <= m; g++) o /= 2, (f & 1 << m - g) > 0 && (l += o);
      return l;
    }, "parsePrecisionBits"), c = B(r, e, t + 1, false, u);
    return s == Math.pow(
      2,
      t + 1
    ) - 1 ? c === 0 ? i === 0 ? 1 / 0 : -1 / 0 : NaN : (i === 0 ? 1 : -1) * Math.pow(2, s - n) * c;
  }, "parseFloatFromBits"), yu = a(function(r) {
    return B(r, 1) == 1 ? -1 * (B(r, 15, 1, true) + 1) : B(r, 15, 1);
  }, "parseInt16"), Yi = a(function(r) {
    return B(r, 1) == 1 ? -1 * (B(
      r,
      31,
      1,
      true
    ) + 1) : B(r, 31, 1);
  }, "parseInt32"), mu = a(function(r) {
    return Ji(r, 23, 8);
  }, "parseFloat32"), gu = a(function(r) {
    return Ji(r, 52, 11);
  }, "parseFloat64"), wu = a(function(r) {
    var e = B(r, 16, 32);
    if (e == 49152) return NaN;
    for (var t = Math.pow(1e4, B(r, 16, 16)), n = 0, i = [], s = B(r, 16), o = 0; o < s; o++) n += B(r, 16, 64 + 16 * o) * t, t /= 1e4;
    var u = Math.pow(10, B(
      r,
      16,
      48
    ));
    return (e === 0 ? 1 : -1) * Math.round(n * u) / u;
  }, "parseNumeric"), Zi = a(function(r, e) {
    var t = B(e, 1), n = B(
      e,
      63,
      1
    ), i = new Date((t === 0 ? 1 : -1) * n / 1e3 + 9466848e5);
    return r || i.setTime(i.getTime() + i.getTimezoneOffset() * 6e4), i.usec = n % 1e3, i.getMicroSeconds = function() {
      return this.usec;
    }, i.setMicroSeconds = function(s) {
      this.usec = s;
    }, i.getUTCMicroSeconds = function() {
      return this.usec;
    }, i;
  }, "parseDate"), ze = a(
    function(r) {
      for (var e = B(
        r,
        32
      ), t = B(r, 32, 32), n = B(r, 32, 64), i = 96, s = [], o = 0; o < e; o++) s[o] = B(r, 32, i), i += 32, i += 32;
      var u = a(function(l) {
        var f = B(r, 32, i);
        if (i += 32, f == 4294967295) return null;
        var m;
        if (l == 23 || l == 20) return m = B(r, f * 8, i), i += f * 8, m;
        if (l == 25) return m = r.toString(this.encoding, i >> 3, (i += f << 3) >> 3), m;
        console.log("ERROR: ElementType not implemented: " + l);
      }, "parseElement"), c = a(function(l, f) {
        var m = [], g;
        if (l.length > 1) {
          var w = l.shift();
          for (g = 0; g < w; g++) m[g] = c(l, f);
          l.unshift(w);
        } else for (g = 0; g < l[0]; g++) m[g] = u(f);
        return m;
      }, "parse");
      return c(s, n);
    },
    "parseArray"
  ), bu = a(function(r) {
    return r.toString("utf8");
  }, "parseText"), xu = a(function(r) {
    return r === null ? null : B(r, 8) > 0;
  }, "parseBool"), vu = a(function(r) {
    r(20, du), r(21, yu), r(23, Yi), r(26, Yi), r(1700, wu), r(700, mu), r(701, gu), r(16, xu), r(1114, Zi.bind(null, false)), r(1184, Zi.bind(null, true)), r(1e3, ze), r(1007, ze), r(1016, ze), r(1008, ze), r(1009, ze), r(25, bu);
  }, "init");
  Xi.exports = { init: vu };
});
var rs = T((ih, ts) => {
  h();
  ts.exports = {
    BOOL: 16,
    BYTEA: 17,
    CHAR: 18,
    INT8: 20,
    INT2: 21,
    INT4: 23,
    REGPROC: 24,
    TEXT: 25,
    OID: 26,
    TID: 27,
    XID: 28,
    CID: 29,
    JSON: 114,
    XML: 142,
    PG_NODE_TREE: 194,
    SMGR: 210,
    PATH: 602,
    POLYGON: 604,
    CIDR: 650,
    FLOAT4: 700,
    FLOAT8: 701,
    ABSTIME: 702,
    RELTIME: 703,
    TINTERVAL: 704,
    CIRCLE: 718,
    MACADDR8: 774,
    MONEY: 790,
    MACADDR: 829,
    INET: 869,
    ACLITEM: 1033,
    BPCHAR: 1042,
    VARCHAR: 1043,
    DATE: 1082,
    TIME: 1083,
    TIMESTAMP: 1114,
    TIMESTAMPTZ: 1184,
    INTERVAL: 1186,
    TIMETZ: 1266,
    BIT: 1560,
    VARBIT: 1562,
    NUMERIC: 1700,
    REFCURSOR: 1790,
    REGPROCEDURE: 2202,
    REGOPER: 2203,
    REGOPERATOR: 2204,
    REGCLASS: 2205,
    REGTYPE: 2206,
    UUID: 2950,
    TXID_SNAPSHOT: 2970,
    PG_LSN: 3220,
    PG_NDISTINCT: 3361,
    PG_DEPENDENCIES: 3402,
    TSVECTOR: 3614,
    TSQUERY: 3615,
    GTSVECTOR: 3642,
    REGCONFIG: 3734,
    REGDICTIONARY: 3769,
    JSONB: 3802,
    REGNAMESPACE: 4089,
    REGROLE: 4096
  };
});
var Je = T((Ze) => {
  h();
  var Su = Ki(), Eu = es(), Au = rr(), Cu = rs();
  Ze.getTypeParser = _u;
  Ze.setTypeParser = Tu;
  Ze.arrayParser = Au;
  Ze.builtins = Cu;
  var Ye = { text: {}, binary: {} };
  function ns(r) {
    return String(r);
  }
  __name(ns, "ns");
  a(ns, "noParse");
  function _u(r, e) {
    return e = e || "text", Ye[e] && Ye[e][r] || ns;
  }
  __name(_u, "_u");
  a(_u, "getTypeParser");
  function Tu(r, e, t) {
    typeof e == "function" && (t = e, e = "text"), Ye[e][r] = t;
  }
  __name(Tu, "Tu");
  a(Tu, "setTypeParser");
  Su.init(function(r, e) {
    Ye.text[r] = e;
  });
  Eu.init(function(r, e) {
    Ye.binary[r] = e;
  });
});
var _t = T((ch, is) => {
  "use strict";
  h();
  var Iu = Je();
  function Ct(r) {
    this._types = r || Iu, this.text = {}, this.binary = {};
  }
  __name(Ct, "Ct");
  a(Ct, "TypeOverrides");
  Ct.prototype.getOverrides = function(r) {
    switch (r) {
      case "text":
        return this.text;
      case "binary":
        return this.binary;
      default:
        return {};
    }
  };
  Ct.prototype.setTypeParser = function(r, e, t) {
    typeof e == "function" && (t = e, e = "text"), this.getOverrides(e)[r] = t;
  };
  Ct.prototype.getTypeParser = function(r, e) {
    return e = e || "text", this.getOverrides(e)[r] || this._types.getTypeParser(r, e);
  };
  is.exports = Ct;
});
function Xe(r) {
  let e = 1779033703, t = 3144134277, n = 1013904242, i = 2773480762, s = 1359893119, o = 2600822924, u = 528734635, c = 1541459225, l = 0, f = 0, m = [
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ], g = a((I, C) => I >>> C | I << 32 - C, "rrot"), w = new Uint32Array(64), S = new Uint8Array(64), k = a(() => {
    for (let R = 0, $ = 0; R < 16; R++, $ += 4) w[R] = S[$] << 24 | S[$ + 1] << 16 | S[$ + 2] << 8 | S[$ + 3];
    for (let R = 16; R < 64; R++) {
      let $ = g(w[R - 15], 7) ^ g(w[R - 15], 18) ^ w[R - 15] >>> 3, Ee = g(
        w[R - 2],
        17
      ) ^ g(w[R - 2], 19) ^ w[R - 2] >>> 10;
      w[R] = w[R - 16] + $ + w[R - 7] + Ee | 0;
    }
    let I = e, C = t, re = n, ne = i, j = s, oe = o, ae = u, me = c;
    for (let R = 0; R < 64; R++) {
      let $ = g(j, 6) ^ g(j, 11) ^ g(j, 25), Ee = j & oe ^ ~j & ae, ue = me + $ + Ee + m[R] + w[R] | 0, Te = g(I, 2) ^ g(
        I,
        13
      ) ^ g(I, 22), ce = I & C ^ I & re ^ C & re, G = Te + ce | 0;
      me = ae, ae = oe, oe = j, j = ne + ue | 0, ne = re, re = C, C = I, I = ue + G | 0;
    }
    e = e + I | 0, t = t + C | 0, n = n + re | 0, i = i + ne | 0, s = s + j | 0, o = o + oe | 0, u = u + ae | 0, c = c + me | 0, f = 0;
  }, "process"), Q = a(
    (I) => {
      typeof I == "string" && (I = new TextEncoder().encode(I));
      for (let C = 0; C < I.length; C++) S[f++] = I[C], f === 64 && k();
      l += I.length;
    },
    "add"
  ), he = a(() => {
    if (S[f++] = 128, f == 64 && k(), f + 8 > 64) {
      for (; f < 64; ) S[f++] = 0;
      k();
    }
    for (; f < 58; ) S[f++] = 0;
    let I = l * 8;
    S[f++] = I / 1099511627776 & 255, S[f++] = I / 4294967296 & 255, S[f++] = I >>> 24, S[f++] = I >>> 16 & 255, S[f++] = I >>> 8 & 255, S[f++] = I & 255, k();
    let C = new Uint8Array(32);
    return C[0] = e >>> 24, C[1] = e >>> 16 & 255, C[2] = e >>> 8 & 255, C[3] = e & 255, C[4] = t >>> 24, C[5] = t >>> 16 & 255, C[6] = t >>> 8 & 255, C[7] = t & 255, C[8] = n >>> 24, C[9] = n >>> 16 & 255, C[10] = n >>> 8 & 255, C[11] = n & 255, C[12] = i >>> 24, C[13] = i >>> 16 & 255, C[14] = i >>> 8 & 255, C[15] = i & 255, C[16] = s >>> 24, C[17] = s >>> 16 & 255, C[18] = s >>> 8 & 255, C[19] = s & 255, C[20] = o >>> 24, C[21] = o >>> 16 & 255, C[22] = o >>> 8 & 255, C[23] = o & 255, C[24] = u >>> 24, C[25] = u >>> 16 & 255, C[26] = u >>> 8 & 255, C[27] = u & 255, C[28] = c >>> 24, C[29] = c >>> 16 & 255, C[30] = c >>> 8 & 255, C[31] = c & 255, C;
  }, "digest");
  return r === void 0 ? { add: Q, digest: he } : (Q(r), he());
}
__name(Xe, "Xe");
var ss = K(() => {
  "use strict";
  h();
  a(Xe, "sha256");
});
var M;
var et;
var os = K(() => {
  "use strict";
  h();
  M = class M2 {
    static {
      __name(this, "M");
    }
    constructor() {
      E(this, "_dataLength", 0);
      E(this, "_bufferLength", 0);
      E(this, "_state", new Int32Array(4));
      E(this, "_buffer", new ArrayBuffer(68));
      E(this, "_buffer8");
      E(this, "_buffer32");
      this._buffer8 = new Uint8Array(this._buffer, 0, 68), this._buffer32 = new Uint32Array(this._buffer, 0, 17), this.start();
    }
    static hashByteArray(e, t = false) {
      return this.onePassHasher.start().appendByteArray(
        e
      ).end(t);
    }
    static hashStr(e, t = false) {
      return this.onePassHasher.start().appendStr(e).end(t);
    }
    static hashAsciiStr(e, t = false) {
      return this.onePassHasher.start().appendAsciiStr(e).end(t);
    }
    static _hex(e) {
      let t = M2.hexChars, n = M2.hexOut, i, s, o, u;
      for (u = 0; u < 4; u += 1) for (s = u * 8, i = e[u], o = 0; o < 8; o += 2) n[s + 1 + o] = t.charAt(i & 15), i >>>= 4, n[s + 0 + o] = t.charAt(
        i & 15
      ), i >>>= 4;
      return n.join("");
    }
    static _md5cycle(e, t) {
      let n = e[0], i = e[1], s = e[2], o = e[3];
      n += (i & s | ~i & o) + t[0] - 680876936 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[1] - 389564586 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[2] + 606105819 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[3] - 1044525330 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[4] - 176418897 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[5] + 1200080426 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[6] - 1473231341 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[7] - 45705983 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[8] + 1770035416 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[9] - 1958414417 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[10] - 42063 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[11] - 1990404162 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[12] + 1804603682 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[13] - 40341101 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[14] - 1502002290 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[15] + 1236535329 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & o | s & ~o) + t[1] - 165796510 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[6] - 1069501632 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[11] + 643717713 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[0] - 373897302 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[5] - 701558691 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[10] + 38016083 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[15] - 660478335 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[4] - 405537848 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[9] + 568446438 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[14] - 1019803690 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[3] - 187363961 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[8] + 1163531501 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[13] - 1444681467 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[2] - 51403784 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[7] + 1735328473 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[12] - 1926607734 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i ^ s ^ o) + t[5] - 378558 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[8] - 2022574463 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[11] + 1839030562 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[14] - 35309556 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[1] - 1530992060 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[4] + 1272893353 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[7] - 155497632 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[10] - 1094730640 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[13] + 681279174 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[0] - 358537222 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[3] - 722521979 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[6] + 76029189 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[9] - 640364487 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[12] - 421815835 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[15] + 530742520 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[2] - 995338651 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (s ^ (i | ~o)) + t[0] - 198630844 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[7] + 1126891415 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[14] - 1416354905 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[5] - 57434055 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[12] + 1700485571 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[3] - 1894986606 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[10] - 1051523 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[1] - 2054922799 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[8] + 1873313359 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[15] - 30611744 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[6] - 1560198380 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[13] + 1309151649 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[4] - 145523070 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[11] - 1120210379 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[2] + 718787259 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[9] - 343485551 | 0, i = (i << 21 | i >>> 11) + s | 0, e[0] = n + e[0] | 0, e[1] = i + e[1] | 0, e[2] = s + e[2] | 0, e[3] = o + e[3] | 0;
    }
    start() {
      return this._dataLength = 0, this._bufferLength = 0, this._state.set(M2.stateIdentity), this;
    }
    appendStr(e) {
      let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o;
      for (o = 0; o < e.length; o += 1) {
        if (s = e.charCodeAt(o), s < 128) t[i++] = s;
        else if (s < 2048) t[i++] = (s >>> 6) + 192, t[i++] = s & 63 | 128;
        else if (s < 55296 || s > 56319) t[i++] = (s >>> 12) + 224, t[i++] = s >>> 6 & 63 | 128, t[i++] = s & 63 | 128;
        else {
          if (s = (s - 55296) * 1024 + (e.charCodeAt(++o) - 56320) + 65536, s > 1114111) throw new Error(
            "Unicode standard supports code points up to U+10FFFF"
          );
          t[i++] = (s >>> 18) + 240, t[i++] = s >>> 12 & 63 | 128, t[i++] = s >>> 6 & 63 | 128, t[i++] = s & 63 | 128;
        }
        i >= 64 && (this._dataLength += 64, M2._md5cycle(this._state, n), i -= 64, n[0] = n[16]);
      }
      return this._bufferLength = i, this;
    }
    appendAsciiStr(e) {
      let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o = 0;
      for (; ; ) {
        for (s = Math.min(e.length - o, 64 - i); s--; ) t[i++] = e.charCodeAt(o++);
        if (i < 64) break;
        this._dataLength += 64, M2._md5cycle(this._state, n), i = 0;
      }
      return this._bufferLength = i, this;
    }
    appendByteArray(e) {
      let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o = 0;
      for (; ; ) {
        for (s = Math.min(e.length - o, 64 - i); s--; ) t[i++] = e[o++];
        if (i < 64) break;
        this._dataLength += 64, M2._md5cycle(this._state, n), i = 0;
      }
      return this._bufferLength = i, this;
    }
    getState() {
      let e = this._state;
      return { buffer: String.fromCharCode.apply(null, Array.from(this._buffer8)), buflen: this._bufferLength, length: this._dataLength, state: [e[0], e[1], e[2], e[3]] };
    }
    setState(e) {
      let t = e.buffer, n = e.state, i = this._state, s;
      for (this._dataLength = e.length, this._bufferLength = e.buflen, i[0] = n[0], i[1] = n[1], i[2] = n[2], i[3] = n[3], s = 0; s < t.length; s += 1) this._buffer8[s] = t.charCodeAt(s);
    }
    end(e = false) {
      let t = this._bufferLength, n = this._buffer8, i = this._buffer32, s = (t >> 2) + 1;
      this._dataLength += t;
      let o = this._dataLength * 8;
      if (n[t] = 128, n[t + 1] = n[t + 2] = n[t + 3] = 0, i.set(M2.buffer32Identity.subarray(s), s), t > 55 && (M2._md5cycle(this._state, i), i.set(M2.buffer32Identity)), o <= 4294967295) i[14] = o;
      else {
        let u = o.toString(16).match(/(.*?)(.{0,8})$/);
        if (u === null) return;
        let c = parseInt(
          u[2],
          16
        ), l = parseInt(u[1], 16) || 0;
        i[14] = c, i[15] = l;
      }
      return M2._md5cycle(this._state, i), e ? this._state : M2._hex(
        this._state
      );
    }
  };
  a(M, "Md5"), E(M, "stateIdentity", new Int32Array([1732584193, -271733879, -1732584194, 271733878])), E(M, "buffer32Identity", new Int32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), E(M, "hexChars", "0123456789abcdef"), E(M, "hexOut", []), E(M, "onePassHasher", new M());
  et = M;
});
var lr = {};
se(lr, { createHash: /* @__PURE__ */ __name(() => Ru, "createHash"), createHmac: /* @__PURE__ */ __name(() => Lu, "createHmac"), randomBytes: /* @__PURE__ */ __name(() => Pu, "randomBytes") });
function Pu(r) {
  return crypto.getRandomValues(d.alloc(r));
}
__name(Pu, "Pu");
function Ru(r) {
  if (r === "sha256") return { update: a(function(e) {
    return { digest: a(
      function() {
        return d.from(Xe(e));
      },
      "digest"
    ) };
  }, "update") };
  if (r === "md5") return { update: a(function(e) {
    return {
      digest: a(function() {
        return typeof e == "string" ? et.hashStr(e) : et.hashByteArray(e);
      }, "digest")
    };
  }, "update") };
  throw new Error(`Hash type '${r}' not supported`);
}
__name(Ru, "Ru");
function Lu(r, e) {
  if (r !== "sha256") throw new Error(`Only sha256 is supported (requested: '${r}')`);
  return { update: a(function(t) {
    return { digest: a(
      function() {
        typeof e == "string" && (e = new TextEncoder().encode(e)), typeof t == "string" && (t = new TextEncoder().encode(
          t
        ));
        let n = e.length;
        if (n > 64) e = Xe(e);
        else if (n < 64) {
          let c = new Uint8Array(64);
          c.set(e), e = c;
        }
        let i = new Uint8Array(
          64
        ), s = new Uint8Array(64);
        for (let c = 0; c < 64; c++) i[c] = 54 ^ e[c], s[c] = 92 ^ e[c];
        let o = new Uint8Array(t.length + 64);
        o.set(i, 0), o.set(t, 64);
        let u = new Uint8Array(96);
        return u.set(s, 0), u.set(Xe(o), 64), d.from(Xe(u));
      },
      "digest"
    ) };
  }, "update") };
}
__name(Lu, "Lu");
var fr = K(() => {
  "use strict";
  h();
  ss();
  os();
  a(Pu, "randomBytes");
  a(Ru, "createHash");
  a(Lu, "createHmac");
});
var tt = T((Sh, hr) => {
  "use strict";
  h();
  hr.exports = {
    host: "localhost",
    user: y.platform === "win32" ? y.env.USERNAME : y.env.USER,
    database: void 0,
    password: null,
    connectionString: void 0,
    port: 5432,
    rows: 0,
    binary: false,
    max: 10,
    idleTimeoutMillis: 3e4,
    client_encoding: "",
    ssl: false,
    application_name: void 0,
    fallback_application_name: void 0,
    options: void 0,
    parseInputDatesAsUTC: false,
    statement_timeout: false,
    lock_timeout: false,
    idle_in_transaction_session_timeout: false,
    query_timeout: false,
    connect_timeout: 0,
    keepalives: 1,
    keepalives_idle: 0
  };
  var ke = Je(), Bu = ke.getTypeParser(20, "text"), Fu = ke.getTypeParser(
    1016,
    "text"
  );
  hr.exports.__defineSetter__("parseInt8", function(r) {
    ke.setTypeParser(20, "text", r ? ke.getTypeParser(
      23,
      "text"
    ) : Bu), ke.setTypeParser(1016, "text", r ? ke.getTypeParser(1007, "text") : Fu);
  });
});
var rt = T((Ah, us) => {
  "use strict";
  h();
  var Mu = (fr(), O(lr)), ku = tt();
  function Ou(r) {
    var e = r.replace(
      /\\/g,
      "\\\\"
    ).replace(/"/g, '\\"');
    return '"' + e + '"';
  }
  __name(Ou, "Ou");
  a(Ou, "escapeElement");
  function as(r) {
    for (var e = "{", t = 0; t < r.length; t++) t > 0 && (e = e + ","), r[t] === null || typeof r[t] > "u" ? e = e + "NULL" : Array.isArray(r[t]) ? e = e + as(r[t]) : r[t] instanceof d ? e += "\\\\x" + r[t].toString("hex") : e += Ou(Tt(r[t]));
    return e = e + "}", e;
  }
  __name(as, "as");
  a(as, "arrayString");
  var Tt = a(function(r, e) {
    if (r == null) return null;
    if (r instanceof d) return r;
    if (ArrayBuffer.isView(r)) {
      var t = d.from(r.buffer, r.byteOffset, r.byteLength);
      return t.length === r.byteLength ? t : t.slice(r.byteOffset, r.byteOffset + r.byteLength);
    }
    return r instanceof Date ? ku.parseInputDatesAsUTC ? Qu(r) : Du(r) : Array.isArray(r) ? as(r) : typeof r == "object" ? Uu(r, e) : r.toString();
  }, "prepareValue");
  function Uu(r, e) {
    if (r && typeof r.toPostgres == "function") {
      if (e = e || [], e.indexOf(r) !== -1) throw new Error('circular reference detected while preparing "' + r + '" for query');
      return e.push(r), Tt(r.toPostgres(Tt), e);
    }
    return JSON.stringify(r);
  }
  __name(Uu, "Uu");
  a(Uu, "prepareObject");
  function W(r, e) {
    for (r = "" + r; r.length < e; ) r = "0" + r;
    return r;
  }
  __name(W, "W");
  a(W, "pad");
  function Du(r) {
    var e = -r.getTimezoneOffset(), t = r.getFullYear(), n = t < 1;
    n && (t = Math.abs(t) + 1);
    var i = W(t, 4) + "-" + W(r.getMonth() + 1, 2) + "-" + W(r.getDate(), 2) + "T" + W(
      r.getHours(),
      2
    ) + ":" + W(r.getMinutes(), 2) + ":" + W(r.getSeconds(), 2) + "." + W(r.getMilliseconds(), 3);
    return e < 0 ? (i += "-", e *= -1) : i += "+", i += W(Math.floor(e / 60), 2) + ":" + W(e % 60, 2), n && (i += " BC"), i;
  }
  __name(Du, "Du");
  a(Du, "dateToString");
  function Qu(r) {
    var e = r.getUTCFullYear(), t = e < 1;
    t && (e = Math.abs(e) + 1);
    var n = W(e, 4) + "-" + W(r.getUTCMonth() + 1, 2) + "-" + W(r.getUTCDate(), 2) + "T" + W(r.getUTCHours(), 2) + ":" + W(r.getUTCMinutes(), 2) + ":" + W(r.getUTCSeconds(), 2) + "." + W(
      r.getUTCMilliseconds(),
      3
    );
    return n += "+00:00", t && (n += " BC"), n;
  }
  __name(Qu, "Qu");
  a(Qu, "dateToStringUTC");
  function qu(r, e, t) {
    return r = typeof r == "string" ? { text: r } : r, e && (typeof e == "function" ? r.callback = e : r.values = e), t && (r.callback = t), r;
  }
  __name(qu, "qu");
  a(qu, "normalizeQueryConfig");
  var pr = a(function(r) {
    return Mu.createHash("md5").update(r, "utf-8").digest("hex");
  }, "md5"), Nu = a(
    function(r, e, t) {
      var n = pr(e + r), i = pr(d.concat([d.from(n), t]));
      return "md5" + i;
    },
    "postgresMd5PasswordHash"
  );
  us.exports = {
    prepareValue: a(function(e) {
      return Tt(e);
    }, "prepareValueWrapper"),
    normalizeQueryConfig: qu,
    postgresMd5PasswordHash: Nu,
    md5: pr
  };
});
var nt = {};
se(nt, { default: /* @__PURE__ */ __name(() => ju, "default") });
var ju;
var it = K(() => {
  "use strict";
  h();
  ju = {};
});
var xs = T((qh, bs) => {
  "use strict";
  h();
  var dr = (fr(), O(lr));
  function $u(r) {
    if (r.indexOf("SCRAM-SHA-256") === -1) throw new Error("SASL: Only mechanism SCRAM-SHA-256 is currently supported");
    let e = dr.randomBytes(
      18
    ).toString("base64");
    return { mechanism: "SCRAM-SHA-256", clientNonce: e, response: "n,,n=*,r=" + e, message: "SASLInitialResponse" };
  }
  __name($u, "$u");
  a($u, "startSession");
  function Gu(r, e, t) {
    if (r.message !== "SASLInitialResponse") throw new Error(
      "SASL: Last message was not SASLInitialResponse"
    );
    if (typeof e != "string") throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string");
    if (typeof t != "string") throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: serverData must be a string");
    let n = zu(t);
    if (n.nonce.startsWith(r.clientNonce)) {
      if (n.nonce.length === r.clientNonce.length) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce is too short");
    } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce does not start with client nonce");
    var i = d.from(n.salt, "base64"), s = Ju(e, i, n.iteration), o = Oe(s, "Client Key"), u = Zu(
      o
    ), c = "n=*,r=" + r.clientNonce, l = "r=" + n.nonce + ",s=" + n.salt + ",i=" + n.iteration, f = "c=biws,r=" + n.nonce, m = c + "," + l + "," + f, g = Oe(u, m), w = ws(o, g), S = w.toString("base64"), k = Oe(s, "Server Key"), Q = Oe(k, m);
    r.message = "SASLResponse", r.serverSignature = Q.toString("base64"), r.response = f + ",p=" + S;
  }
  __name(Gu, "Gu");
  a(Gu, "continueSession");
  function Ku(r, e) {
    if (r.message !== "SASLResponse") throw new Error("SASL: Last message was not SASLResponse");
    if (typeof e != "string") throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: serverData must be a string");
    let { serverSignature: t } = Yu(
      e
    );
    if (t !== r.serverSignature) throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature does not match");
  }
  __name(Ku, "Ku");
  a(Ku, "finalizeSession");
  function Vu(r) {
    if (typeof r != "string") throw new TypeError("SASL: text must be a string");
    return r.split("").map((e, t) => r.charCodeAt(t)).every((e) => e >= 33 && e <= 43 || e >= 45 && e <= 126);
  }
  __name(Vu, "Vu");
  a(Vu, "isPrintableChars");
  function ms(r) {
    return /^(?:[a-zA-Z0-9+/]{4})*(?:[a-zA-Z0-9+/]{2}==|[a-zA-Z0-9+/]{3}=)?$/.test(r);
  }
  __name(ms, "ms");
  a(ms, "isBase64");
  function gs(r) {
    if (typeof r != "string") throw new TypeError("SASL: attribute pairs text must be a string");
    return new Map(r.split(",").map((e) => {
      if (!/^.=/.test(e)) throw new Error("SASL: Invalid attribute pair entry");
      let t = e[0], n = e.substring(2);
      return [t, n];
    }));
  }
  __name(gs, "gs");
  a(gs, "parseAttributePairs");
  function zu(r) {
    let e = gs(r), t = e.get("r");
    if (t) {
      if (!Vu(t)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce must only contain printable characters");
    } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce missing");
    let n = e.get("s");
    if (n) {
      if (!ms(n)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt must be base64");
    } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt missing");
    let i = e.get("i");
    if (i) {
      if (!/^[1-9][0-9]*$/.test(i)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: invalid iteration count");
    } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: iteration missing");
    let s = parseInt(i, 10);
    return { nonce: t, salt: n, iteration: s };
  }
  __name(zu, "zu");
  a(zu, "parseServerFirstMessage");
  function Yu(r) {
    let t = gs(r).get("v");
    if (t) {
      if (!ms(t)) throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature must be base64");
    } else throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature is missing");
    return { serverSignature: t };
  }
  __name(Yu, "Yu");
  a(Yu, "parseServerFinalMessage");
  function ws(r, e) {
    if (!d.isBuffer(r)) throw new TypeError("first argument must be a Buffer");
    if (!d.isBuffer(e)) throw new TypeError(
      "second argument must be a Buffer"
    );
    if (r.length !== e.length) throw new Error("Buffer lengths must match");
    if (r.length === 0) throw new Error("Buffers cannot be empty");
    return d.from(r.map((t, n) => r[n] ^ e[n]));
  }
  __name(ws, "ws");
  a(ws, "xorBuffers");
  function Zu(r) {
    return dr.createHash("sha256").update(r).digest();
  }
  __name(Zu, "Zu");
  a(Zu, "sha256");
  function Oe(r, e) {
    return dr.createHmac("sha256", r).update(e).digest();
  }
  __name(Oe, "Oe");
  a(Oe, "hmacSha256");
  function Ju(r, e, t) {
    for (var n = Oe(
      r,
      d.concat([e, d.from([0, 0, 0, 1])])
    ), i = n, s = 0; s < t - 1; s++) n = Oe(r, n), i = ws(i, n);
    return i;
  }
  __name(Ju, "Ju");
  a(Ju, "Hi");
  bs.exports = { startSession: $u, continueSession: Gu, finalizeSession: Ku };
});
var yr = {};
se(yr, { join: /* @__PURE__ */ __name(() => Xu, "join") });
function Xu(...r) {
  return r.join("/");
}
__name(Xu, "Xu");
var mr = K(() => {
  "use strict";
  h();
  a(
    Xu,
    "join"
  );
});
var gr = {};
se(gr, { stat: /* @__PURE__ */ __name(() => ec, "stat") });
function ec(r, e) {
  e(new Error("No filesystem"));
}
__name(ec, "ec");
var wr = K(() => {
  "use strict";
  h();
  a(ec, "stat");
});
var br = {};
se(br, { default: /* @__PURE__ */ __name(() => tc, "default") });
var tc;
var xr = K(() => {
  "use strict";
  h();
  tc = {};
});
var vs = {};
se(vs, { StringDecoder: /* @__PURE__ */ __name(() => vr, "StringDecoder") });
var Sr;
var vr;
var Ss = K(() => {
  "use strict";
  h();
  Sr = class Sr {
    static {
      __name(this, "Sr");
    }
    constructor(e) {
      E(this, "td");
      this.td = new TextDecoder(e);
    }
    write(e) {
      return this.td.decode(e, { stream: true });
    }
    end(e) {
      return this.td.decode(e);
    }
  };
  a(Sr, "StringDecoder");
  vr = Sr;
});
var _s = T((Yh, Cs) => {
  "use strict";
  h();
  var { Transform: rc } = (xr(), O(br)), { StringDecoder: nc } = (Ss(), O(vs)), Se = /* @__PURE__ */ Symbol(
    "last"
  ), It = /* @__PURE__ */ Symbol("decoder");
  function ic(r, e, t) {
    let n;
    if (this.overflow) {
      if (n = this[It].write(r).split(
        this.matcher
      ), n.length === 1) return t();
      n.shift(), this.overflow = false;
    } else this[Se] += this[It].write(r), n = this[Se].split(this.matcher);
    this[Se] = n.pop();
    for (let i = 0; i < n.length; i++) try {
      As(this, this.mapper(n[i]));
    } catch (s) {
      return t(s);
    }
    if (this.overflow = this[Se].length > this.maxLength, this.overflow && !this.skipOverflow) {
      t(new Error(
        "maximum buffer reached"
      ));
      return;
    }
    t();
  }
  __name(ic, "ic");
  a(ic, "transform");
  function sc(r) {
    if (this[Se] += this[It].end(), this[Se])
      try {
        As(this, this.mapper(this[Se]));
      } catch (e) {
        return r(e);
      }
    r();
  }
  __name(sc, "sc");
  a(sc, "flush");
  function As(r, e) {
    e !== void 0 && r.push(e);
  }
  __name(As, "As");
  a(As, "push");
  function Es(r) {
    return r;
  }
  __name(Es, "Es");
  a(Es, "noop");
  function oc(r, e, t) {
    switch (r = r || /\r?\n/, e = e || Es, t = t || {}, arguments.length) {
      case 1:
        typeof r == "function" ? (e = r, r = /\r?\n/) : typeof r == "object" && !(r instanceof RegExp) && !r[Symbol.split] && (t = r, r = /\r?\n/);
        break;
      case 2:
        typeof r == "function" ? (t = e, e = r, r = /\r?\n/) : typeof e == "object" && (t = e, e = Es);
    }
    t = Object.assign({}, t), t.autoDestroy = true, t.transform = ic, t.flush = sc, t.readableObjectMode = true;
    let n = new rc(t);
    return n[Se] = "", n[It] = new nc("utf8"), n.matcher = r, n.mapper = e, n.maxLength = t.maxLength, n.skipOverflow = t.skipOverflow || false, n.overflow = false, n._destroy = function(i, s) {
      this._writableState.errorEmitted = false, s(i);
    }, n;
  }
  __name(oc, "oc");
  a(oc, "split");
  Cs.exports = oc;
});
var Ps = T((Xh, ye) => {
  "use strict";
  h();
  var Ts = (mr(), O(yr)), ac = (xr(), O(br)).Stream, uc = _s(), Is = (it(), O(nt)), cc = 5432, Pt = y.platform === "win32", st = y.stderr, lc = 56, fc = 7, hc = 61440, pc = 32768;
  function dc(r) {
    return (r & hc) == pc;
  }
  __name(dc, "dc");
  a(dc, "isRegFile");
  var Ue = ["host", "port", "database", "user", "password"], Er = Ue.length, yc = Ue[Er - 1];
  function Ar() {
    var r = st instanceof ac && st.writable === true;
    if (r) {
      var e = Array.prototype.slice.call(arguments).concat(`
`);
      st.write(Is.format.apply(Is, e));
    }
  }
  __name(Ar, "Ar");
  a(Ar, "warn");
  Object.defineProperty(ye.exports, "isWin", { get: a(function() {
    return Pt;
  }, "get"), set: a(function(r) {
    Pt = r;
  }, "set") });
  ye.exports.warnTo = function(r) {
    var e = st;
    return st = r, e;
  };
  ye.exports.getFileName = function(r) {
    var e = r || y.env, t = e.PGPASSFILE || (Pt ? Ts.join(e.APPDATA || "./", "postgresql", "pgpass.conf") : Ts.join(e.HOME || "./", ".pgpass"));
    return t;
  };
  ye.exports.usePgPass = function(r, e) {
    return Object.prototype.hasOwnProperty.call(y.env, "PGPASSWORD") ? false : Pt ? true : (e = e || "<unkn>", dc(r.mode) ? r.mode & (lc | fc) ? (Ar('WARNING: password file "%s" has group or world access; permissions should be u=rw (0600) or less', e), false) : true : (Ar('WARNING: password file "%s" is not a plain file', e), false));
  };
  var mc = ye.exports.match = function(r, e) {
    return Ue.slice(0, -1).reduce(function(t, n, i) {
      return i == 1 && Number(r[n] || cc) === Number(
        e[n]
      ) ? t && true : t && (e[n] === "*" || e[n] === r[n]);
    }, true);
  };
  ye.exports.getPassword = function(r, e, t) {
    var n, i = e.pipe(
      uc()
    );
    function s(c) {
      var l = gc(c);
      l && wc(l) && mc(r, l) && (n = l[yc], i.end());
    }
    __name(s, "s");
    a(s, "onLine");
    var o = a(function() {
      e.destroy(), t(n);
    }, "onEnd"), u = a(function(c) {
      e.destroy(), Ar("WARNING: error on reading file: %s", c), t(
        void 0
      );
    }, "onErr");
    e.on("error", u), i.on("data", s).on("end", o).on("error", u);
  };
  var gc = ye.exports.parseLine = function(r) {
    if (r.length < 11 || r.match(/^\s+#/)) return null;
    for (var e = "", t = "", n = 0, i = 0, s = 0, o = {}, u = false, c = a(
      function(f, m, g) {
        var w = r.substring(m, g);
        Object.hasOwnProperty.call(y.env, "PGPASS_NO_DEESCAPE") || (w = w.replace(/\\([:\\])/g, "$1")), o[Ue[f]] = w;
      },
      "addToObj"
    ), l = 0; l < r.length - 1; l += 1) {
      if (e = r.charAt(l + 1), t = r.charAt(
        l
      ), u = n == Er - 1, u) {
        c(n, i);
        break;
      }
      l >= 0 && e == ":" && t !== "\\" && (c(n, i, l + 1), i = l + 2, n += 1);
    }
    return o = Object.keys(o).length === Er ? o : null, o;
  }, wc = ye.exports.isValidEntry = function(r) {
    for (var e = { 0: function(o) {
      return o.length > 0;
    }, 1: function(o) {
      return o === "*" ? true : (o = Number(o), isFinite(o) && o > 0 && o < 9007199254740992 && Math.floor(o) === o);
    }, 2: function(o) {
      return o.length > 0;
    }, 3: function(o) {
      return o.length > 0;
    }, 4: function(o) {
      return o.length > 0;
    } }, t = 0; t < Ue.length; t += 1) {
      var n = e[t], i = r[Ue[t]] || "", s = n(i);
      if (!s) return false;
    }
    return true;
  };
});
var Ls = T((np, Cr) => {
  "use strict";
  h();
  var rp = (mr(), O(yr)), Rs = (wr(), O(gr)), Rt = Ps();
  Cr.exports = function(r, e) {
    var t = Rt.getFileName();
    Rs.stat(t, function(n, i) {
      if (n || !Rt.usePgPass(i, t)) return e(void 0);
      var s = Rs.createReadStream(
        t
      );
      Rt.getPassword(r, s, e);
    });
  };
  Cr.exports.warnTo = Rt.warnTo;
});
var Bs = {};
se(Bs, { default: /* @__PURE__ */ __name(() => bc, "default") });
var bc;
var Fs = K(() => {
  "use strict";
  h();
  bc = {};
});
var Ms = {};
se(Ms, { parse: /* @__PURE__ */ __name(() => xc, "parse") });
function xc(r, e = false) {
  let { protocol: t } = new URL(r), n = "http:" + r.substring(
    t.length
  ), { username: i, password: s, host: o, hostname: u, port: c, pathname: l, search: f, searchParams: m, hash: g } = new URL(
    n
  );
  s = decodeURIComponent(s), i = decodeURIComponent(i), l = decodeURIComponent(l);
  let w = i + ":" + s, S = e ? Object.fromEntries(m.entries()) : f;
  return {
    href: r,
    protocol: t,
    auth: w,
    username: i,
    password: s,
    host: o,
    hostname: u,
    port: c,
    pathname: l,
    search: f,
    query: S,
    hash: g
  };
}
__name(xc, "xc");
var ks = K(() => {
  "use strict";
  h();
  a(xc, "parse");
});
var Ir = T((up, Os) => {
  "use strict";
  h();
  var vc = (ks(), O(Ms)), _r = (wr(), O(gr));
  function Tr(r) {
    if (r.charAt(0) === "/") {
      var t = r.split(" ");
      return { host: t[0], database: t[1] };
    }
    var e = vc.parse(/ |%[^a-f0-9]|%[a-f0-9][^a-f0-9]/i.test(r) ? encodeURI(r).replace(/\%25(\d\d)/g, "%$1") : r, true), t = e.query;
    for (var n in t) Array.isArray(t[n]) && (t[n] = t[n][t[n].length - 1]);
    var i = (e.auth || ":").split(":");
    if (t.user = i[0], t.password = i.splice(1).join(
      ":"
    ), t.port = e.port, e.protocol == "socket:") return t.host = decodeURI(e.pathname), t.database = e.query.db, t.client_encoding = e.query.encoding, t;
    t.host || (t.host = e.hostname);
    var s = e.pathname;
    if (!t.host && s && /^%2f/i.test(s)) {
      var o = s.split("/");
      t.host = decodeURIComponent(o[0]), s = o.splice(1).join("/");
    }
    switch (s && s.charAt(
      0
    ) === "/" && (s = s.slice(1) || null), t.database = s && decodeURI(s), (t.ssl === "true" || t.ssl === "1") && (t.ssl = true), t.ssl === "0" && (t.ssl = false), (t.sslcert || t.sslkey || t.sslrootcert || t.sslmode) && (t.ssl = {}), t.sslcert && (t.ssl.cert = _r.readFileSync(t.sslcert).toString()), t.sslkey && (t.ssl.key = _r.readFileSync(t.sslkey).toString()), t.sslrootcert && (t.ssl.ca = _r.readFileSync(t.sslrootcert).toString()), t.sslmode) {
      case "disable": {
        t.ssl = false;
        break;
      }
      case "prefer":
      case "require":
      case "verify-ca":
      case "verify-full":
        break;
      case "no-verify": {
        t.ssl.rejectUnauthorized = false;
        break;
      }
    }
    return t;
  }
  __name(Tr, "Tr");
  a(Tr, "parse");
  Os.exports = Tr;
  Tr.parse = Tr;
});
var Lt = T((fp, Qs) => {
  "use strict";
  h();
  var Sc = (Fs(), O(Bs)), Ds = tt(), Us = Ir().parse, H = a(function(r, e, t) {
    return t === void 0 ? t = y.env["PG" + r.toUpperCase()] : t === false || (t = y.env[t]), e[r] || t || Ds[r];
  }, "val"), Ec = a(function() {
    switch (y.env.PGSSLMODE) {
      case "disable":
        return false;
      case "prefer":
      case "require":
      case "verify-ca":
      case "verify-full":
        return true;
      case "no-verify":
        return { rejectUnauthorized: false };
    }
    return Ds.ssl;
  }, "readSSLConfigFromEnvironment"), De = a(function(r) {
    return "'" + ("" + r).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
  }, "quoteParamValue"), te = a(function(r, e, t) {
    var n = e[t];
    n != null && r.push(t + "=" + De(n));
  }, "add"), Rr = class Rr {
    static {
      __name(this, "Rr");
    }
    constructor(e) {
      e = typeof e == "string" ? Us(e) : e || {}, e.connectionString && (e = Object.assign({}, e, Us(e.connectionString))), this.user = H("user", e), this.database = H("database", e), this.database === void 0 && (this.database = this.user), this.port = parseInt(H("port", e), 10), this.host = H("host", e), Object.defineProperty(this, "password", {
        configurable: true,
        enumerable: false,
        writable: true,
        value: H("password", e)
      }), this.binary = H("binary", e), this.options = H("options", e), this.ssl = typeof e.ssl > "u" ? Ec() : e.ssl, typeof this.ssl == "string" && this.ssl === "true" && (this.ssl = true), this.ssl === "no-verify" && (this.ssl = { rejectUnauthorized: false }), this.ssl && this.ssl.key && Object.defineProperty(this.ssl, "key", { enumerable: false }), this.client_encoding = H("client_encoding", e), this.replication = H("replication", e), this.isDomainSocket = !(this.host || "").indexOf("/"), this.application_name = H("application_name", e, "PGAPPNAME"), this.fallback_application_name = H("fallback_application_name", e, false), this.statement_timeout = H("statement_timeout", e, false), this.lock_timeout = H("lock_timeout", e, false), this.idle_in_transaction_session_timeout = H("idle_in_transaction_session_timeout", e, false), this.query_timeout = H("query_timeout", e, false), e.connectionTimeoutMillis === void 0 ? this.connect_timeout = y.env.PGCONNECT_TIMEOUT || 0 : this.connect_timeout = Math.floor(e.connectionTimeoutMillis / 1e3), e.keepAlive === false ? this.keepalives = 0 : e.keepAlive === true && (this.keepalives = 1), typeof e.keepAliveInitialDelayMillis == "number" && (this.keepalives_idle = Math.floor(e.keepAliveInitialDelayMillis / 1e3));
    }
    getLibpqConnectionString(e) {
      var t = [];
      te(t, this, "user"), te(t, this, "password"), te(t, this, "port"), te(t, this, "application_name"), te(
        t,
        this,
        "fallback_application_name"
      ), te(t, this, "connect_timeout"), te(t, this, "options");
      var n = typeof this.ssl == "object" ? this.ssl : this.ssl ? { sslmode: this.ssl } : {};
      if (te(t, n, "sslmode"), te(t, n, "sslca"), te(t, n, "sslkey"), te(t, n, "sslcert"), te(t, n, "sslrootcert"), this.database && t.push("dbname=" + De(this.database)), this.replication && t.push("replication=" + De(this.replication)), this.host && t.push("host=" + De(this.host)), this.isDomainSocket) return e(null, t.join(" "));
      this.client_encoding && t.push("client_encoding=" + De(this.client_encoding)), Sc.lookup(this.host, function(i, s) {
        return i ? e(i, null) : (t.push("hostaddr=" + De(s)), e(null, t.join(" ")));
      });
    }
  };
  a(Rr, "ConnectionParameters");
  var Pr = Rr;
  Qs.exports = Pr;
});
var Ws = T((dp, Ns) => {
  "use strict";
  h();
  var Ac = Je(), qs = /^([A-Za-z]+)(?: (\d+))?(?: (\d+))?/, Br = class Br {
    static {
      __name(this, "Br");
    }
    constructor(e, t) {
      this.command = null, this.rowCount = null, this.oid = null, this.rows = [], this.fields = [], this._parsers = void 0, this._types = t, this.RowCtor = null, this.rowAsArray = e === "array", this.rowAsArray && (this.parseRow = this._parseRowAsArray);
    }
    addCommandComplete(e) {
      var t;
      e.text ? t = qs.exec(e.text) : t = qs.exec(e.command), t && (this.command = t[1], t[3] ? (this.oid = parseInt(
        t[2],
        10
      ), this.rowCount = parseInt(t[3], 10)) : t[2] && (this.rowCount = parseInt(t[2], 10)));
    }
    _parseRowAsArray(e) {
      for (var t = new Array(
        e.length
      ), n = 0, i = e.length; n < i; n++) {
        var s = e[n];
        s !== null ? t[n] = this._parsers[n](s) : t[n] = null;
      }
      return t;
    }
    parseRow(e) {
      for (var t = {}, n = 0, i = e.length; n < i; n++) {
        var s = e[n], o = this.fields[n].name;
        s !== null ? t[o] = this._parsers[n](
          s
        ) : t[o] = null;
      }
      return t;
    }
    addRow(e) {
      this.rows.push(e);
    }
    addFields(e) {
      this.fields = e, this.fields.length && (this._parsers = new Array(e.length));
      for (var t = 0; t < e.length; t++) {
        var n = e[t];
        this._types ? this._parsers[t] = this._types.getTypeParser(n.dataTypeID, n.format || "text") : this._parsers[t] = Ac.getTypeParser(n.dataTypeID, n.format || "text");
      }
    }
  };
  a(Br, "Result");
  var Lr = Br;
  Ns.exports = Lr;
});
var Gs = T((gp, $s) => {
  "use strict";
  h();
  var { EventEmitter: Cc } = ve(), Hs = Ws(), js = rt(), Mr = class Mr extends Cc {
    static {
      __name(this, "Mr");
    }
    constructor(e, t, n) {
      super(), e = js.normalizeQueryConfig(e, t, n), this.text = e.text, this.values = e.values, this.rows = e.rows, this.types = e.types, this.name = e.name, this.binary = e.binary, this.portal = e.portal || "", this.callback = e.callback, this._rowMode = e.rowMode, y.domain && e.callback && (this.callback = y.domain.bind(e.callback)), this._result = new Hs(this._rowMode, this.types), this._results = this._result, this.isPreparedStatement = false, this._canceledDueToError = false, this._promise = null;
    }
    requiresPreparation() {
      return this.name || this.rows ? true : !this.text || !this.values ? false : this.values.length > 0;
    }
    _checkForMultirow() {
      this._result.command && (Array.isArray(this._results) || (this._results = [this._result]), this._result = new Hs(this._rowMode, this.types), this._results.push(this._result));
    }
    handleRowDescription(e) {
      this._checkForMultirow(), this._result.addFields(e.fields), this._accumulateRows = this.callback || !this.listeners("row").length;
    }
    handleDataRow(e) {
      let t;
      if (!this._canceledDueToError) {
        try {
          t = this._result.parseRow(
            e.fields
          );
        } catch (n) {
          this._canceledDueToError = n;
          return;
        }
        this.emit("row", t, this._result), this._accumulateRows && this._result.addRow(t);
      }
    }
    handleCommandComplete(e, t) {
      this._checkForMultirow(), this._result.addCommandComplete(
        e
      ), this.rows && t.sync();
    }
    handleEmptyQuery(e) {
      this.rows && e.sync();
    }
    handleError(e, t) {
      if (this._canceledDueToError && (e = this._canceledDueToError, this._canceledDueToError = false), this.callback) return this.callback(e);
      this.emit("error", e);
    }
    handleReadyForQuery(e) {
      if (this._canceledDueToError) return this.handleError(
        this._canceledDueToError,
        e
      );
      if (this.callback) try {
        this.callback(null, this._results);
      } catch (t) {
        y.nextTick(() => {
          throw t;
        });
      }
      this.emit(
        "end",
        this._results
      );
    }
    submit(e) {
      if (typeof this.text != "string" && typeof this.name != "string") return new Error(
        "A query must have either text or a name. Supplying neither is unsupported."
      );
      let t = e.parsedStatements[this.name];
      return this.text && t && this.text !== t ? new Error(`Prepared statements must be unique - '${this.name}' was used for a different statement`) : this.values && !Array.isArray(this.values) ? new Error("Query values must be an array") : (this.requiresPreparation() ? this.prepare(e) : e.query(this.text), null);
    }
    hasBeenParsed(e) {
      return this.name && e.parsedStatements[this.name];
    }
    handlePortalSuspended(e) {
      this._getRows(e, this.rows);
    }
    _getRows(e, t) {
      e.execute({ portal: this.portal, rows: t }), t ? e.flush() : e.sync();
    }
    prepare(e) {
      this.isPreparedStatement = true, this.hasBeenParsed(e) || e.parse({ text: this.text, name: this.name, types: this.types });
      try {
        e.bind({ portal: this.portal, statement: this.name, values: this.values, binary: this.binary, valueMapper: js.prepareValue });
      } catch (t) {
        this.handleError(t, e);
        return;
      }
      e.describe({ type: "P", name: this.portal || "" }), this._getRows(e, this.rows);
    }
    handleCopyInResponse(e) {
      e.sendCopyFail("No source stream defined");
    }
    handleCopyData(e, t) {
    }
  };
  a(Mr, "Query");
  var Fr = Mr;
  $s.exports = Fr;
});
var ln = T((_) => {
  "use strict";
  h();
  Object.defineProperty(_, "__esModule", { value: true });
  _.NoticeMessage = _.DataRowMessage = _.CommandCompleteMessage = _.ReadyForQueryMessage = _.NotificationResponseMessage = _.BackendKeyDataMessage = _.AuthenticationMD5Password = _.ParameterStatusMessage = _.ParameterDescriptionMessage = _.RowDescriptionMessage = _.Field = _.CopyResponse = _.CopyDataMessage = _.DatabaseError = _.copyDone = _.emptyQuery = _.replicationStart = _.portalSuspended = _.noData = _.closeComplete = _.bindComplete = _.parseComplete = void 0;
  _.parseComplete = { name: "parseComplete", length: 5 };
  _.bindComplete = { name: "bindComplete", length: 5 };
  _.closeComplete = { name: "closeComplete", length: 5 };
  _.noData = { name: "noData", length: 5 };
  _.portalSuspended = { name: "portalSuspended", length: 5 };
  _.replicationStart = { name: "replicationStart", length: 4 };
  _.emptyQuery = { name: "emptyQuery", length: 4 };
  _.copyDone = { name: "copyDone", length: 4 };
  var zr = class zr extends Error {
    static {
      __name(this, "zr");
    }
    constructor(e, t, n) {
      super(e), this.length = t, this.name = n;
    }
  };
  a(zr, "DatabaseError");
  var kr = zr;
  _.DatabaseError = kr;
  var Yr = class Yr {
    static {
      __name(this, "Yr");
    }
    constructor(e, t) {
      this.length = e, this.chunk = t, this.name = "copyData";
    }
  };
  a(Yr, "CopyDataMessage");
  var Or = Yr;
  _.CopyDataMessage = Or;
  var Zr = class Zr {
    static {
      __name(this, "Zr");
    }
    constructor(e, t, n, i) {
      this.length = e, this.name = t, this.binary = n, this.columnTypes = new Array(i);
    }
  };
  a(Zr, "CopyResponse");
  var Ur = Zr;
  _.CopyResponse = Ur;
  var Jr = class Jr {
    static {
      __name(this, "Jr");
    }
    constructor(e, t, n, i, s, o, u) {
      this.name = e, this.tableID = t, this.columnID = n, this.dataTypeID = i, this.dataTypeSize = s, this.dataTypeModifier = o, this.format = u;
    }
  };
  a(Jr, "Field");
  var Dr = Jr;
  _.Field = Dr;
  var Xr = class Xr {
    static {
      __name(this, "Xr");
    }
    constructor(e, t) {
      this.length = e, this.fieldCount = t, this.name = "rowDescription", this.fields = new Array(this.fieldCount);
    }
  };
  a(Xr, "RowDescriptionMessage");
  var Qr = Xr;
  _.RowDescriptionMessage = Qr;
  var en = class en {
    static {
      __name(this, "en");
    }
    constructor(e, t) {
      this.length = e, this.parameterCount = t, this.name = "parameterDescription", this.dataTypeIDs = new Array(this.parameterCount);
    }
  };
  a(en, "ParameterDescriptionMessage");
  var qr = en;
  _.ParameterDescriptionMessage = qr;
  var tn = class tn {
    static {
      __name(this, "tn");
    }
    constructor(e, t, n) {
      this.length = e, this.parameterName = t, this.parameterValue = n, this.name = "parameterStatus";
    }
  };
  a(tn, "ParameterStatusMessage");
  var Nr = tn;
  _.ParameterStatusMessage = Nr;
  var rn = class rn {
    static {
      __name(this, "rn");
    }
    constructor(e, t) {
      this.length = e, this.salt = t, this.name = "authenticationMD5Password";
    }
  };
  a(rn, "AuthenticationMD5Password");
  var Wr = rn;
  _.AuthenticationMD5Password = Wr;
  var nn = class nn {
    static {
      __name(this, "nn");
    }
    constructor(e, t, n) {
      this.length = e, this.processID = t, this.secretKey = n, this.name = "backendKeyData";
    }
  };
  a(nn, "BackendKeyDataMessage");
  var Hr = nn;
  _.BackendKeyDataMessage = Hr;
  var sn = class sn {
    static {
      __name(this, "sn");
    }
    constructor(e, t, n, i) {
      this.length = e, this.processId = t, this.channel = n, this.payload = i, this.name = "notification";
    }
  };
  a(sn, "NotificationResponseMessage");
  var jr = sn;
  _.NotificationResponseMessage = jr;
  var on = class on {
    static {
      __name(this, "on");
    }
    constructor(e, t) {
      this.length = e, this.status = t, this.name = "readyForQuery";
    }
  };
  a(on, "ReadyForQueryMessage");
  var $r = on;
  _.ReadyForQueryMessage = $r;
  var an = class an {
    static {
      __name(this, "an");
    }
    constructor(e, t) {
      this.length = e, this.text = t, this.name = "commandComplete";
    }
  };
  a(an, "CommandCompleteMessage");
  var Gr = an;
  _.CommandCompleteMessage = Gr;
  var un = class un {
    static {
      __name(this, "un");
    }
    constructor(e, t) {
      this.length = e, this.fields = t, this.name = "dataRow", this.fieldCount = t.length;
    }
  };
  a(un, "DataRowMessage");
  var Kr = un;
  _.DataRowMessage = Kr;
  var cn = class cn {
    static {
      __name(this, "cn");
    }
    constructor(e, t) {
      this.length = e, this.message = t, this.name = "notice";
    }
  };
  a(cn, "NoticeMessage");
  var Vr = cn;
  _.NoticeMessage = Vr;
});
var Ks = T((Bt) => {
  "use strict";
  h();
  Object.defineProperty(Bt, "__esModule", { value: true });
  Bt.Writer = void 0;
  var hn = class hn {
    static {
      __name(this, "hn");
    }
    constructor(e = 256) {
      this.size = e, this.offset = 5, this.headerPosition = 0, this.buffer = d.allocUnsafe(e);
    }
    ensure(e) {
      if (this.buffer.length - this.offset < e) {
        let n = this.buffer, i = n.length + (n.length >> 1) + e;
        this.buffer = d.allocUnsafe(i), n.copy(
          this.buffer
        );
      }
    }
    addInt32(e) {
      return this.ensure(4), this.buffer[this.offset++] = e >>> 24 & 255, this.buffer[this.offset++] = e >>> 16 & 255, this.buffer[this.offset++] = e >>> 8 & 255, this.buffer[this.offset++] = e >>> 0 & 255, this;
    }
    addInt16(e) {
      return this.ensure(2), this.buffer[this.offset++] = e >>> 8 & 255, this.buffer[this.offset++] = e >>> 0 & 255, this;
    }
    addCString(e) {
      if (!e) this.ensure(1);
      else {
        let t = d.byteLength(e);
        this.ensure(t + 1), this.buffer.write(e, this.offset, "utf-8"), this.offset += t;
      }
      return this.buffer[this.offset++] = 0, this;
    }
    addString(e = "") {
      let t = d.byteLength(e);
      return this.ensure(t), this.buffer.write(e, this.offset), this.offset += t, this;
    }
    addInt32PrefixedString(e) {
      let t = d.byteLength(e);
      this.ensure(4 + t);
      let n = this.buffer, i = this.offset;
      return n[i++] = t >>> 24 & 255, n[i++] = t >>> 16 & 255, n[i++] = t >>> 8 & 255, n[i++] = t >>> 0 & 255, n.write(e, i, "utf-8"), this.offset = i + t, this;
    }
    add(e) {
      return this.ensure(e.length), e.copy(this.buffer, this.offset), this.offset += e.length, this;
    }
    join(e) {
      if (e) {
        this.buffer[this.headerPosition] = e;
        let t = this.offset - (this.headerPosition + 1);
        this.buffer.writeInt32BE(t, this.headerPosition + 1);
      }
      return this.buffer.slice(e ? 0 : 5, this.offset);
    }
    flush(e) {
      let t = this.join(e);
      return this.offset = 5, this.headerPosition = 0, this.buffer = d.allocUnsafe(this.size), t;
    }
    clear() {
      this.offset = 5, this.headerPosition = 0;
    }
  };
  a(hn, "Writer");
  var fn = hn;
  Bt.Writer = fn;
});
var zs = T((Mt) => {
  "use strict";
  h();
  Object.defineProperty(Mt, "__esModule", { value: true });
  Mt.serialize = void 0;
  var pn = Ks(), L = new pn.Writer(), _c = a((r) => {
    L.addInt16(3).addInt16(0);
    for (let n of Object.keys(r)) L.addCString(
      n
    ).addCString(r[n]);
    L.addCString("client_encoding").addCString("UTF8");
    let e = L.addCString("").flush(), t = e.length + 4;
    return new pn.Writer().addInt32(t).add(e).flush();
  }, "startup"), Tc = a(() => {
    let r = d.allocUnsafe(
      8
    );
    return r.writeInt32BE(8, 0), r.writeInt32BE(80877103, 4), r;
  }, "requestSsl"), Ic = a((r) => L.addCString(r).flush(
    112
  ), "password"), Pc = a(function(r, e) {
    return L.addCString(r).addInt32PrefixedString(e), L.flush(112);
  }, "sendSASLInitialResponseMessage"), Rc = a(function(r) {
    return L.addString(r).flush(112);
  }, "sendSCRAMClientFinalMessage"), Lc = a((r) => L.addCString(r).flush(81), "query"), Vs = [], Bc = a((r) => {
    let e = r.name || "";
    e.length > 63 && (console.error("Warning! Postgres only supports 63 characters for query names."), console.error("You supplied %s (%s)", e, e.length), console.error("This can cause conflicts and silent errors executing queries"));
    let t = r.types || Vs, n = t.length, i = L.addCString(e).addCString(r.text).addInt16(n);
    for (let s = 0; s < n; s++) i.addInt32(t[s]);
    return L.flush(80);
  }, "parse"), Qe = new pn.Writer(), Fc = a(function(r, e) {
    for (let t = 0; t < r.length; t++) {
      let n = e ? e(r[t], t) : r[t];
      n == null ? (L.addInt16(0), Qe.addInt32(-1)) : n instanceof d ? (L.addInt16(
        1
      ), Qe.addInt32(n.length), Qe.add(n)) : (L.addInt16(0), Qe.addInt32PrefixedString(n));
    }
  }, "writeValues"), Mc = a(
    (r = {}) => {
      let e = r.portal || "", t = r.statement || "", n = r.binary || false, i = r.values || Vs, s = i.length;
      L.addCString(
        e
      ).addCString(t), L.addInt16(s);
      try {
        Fc(i, r.valueMapper);
      } catch (o) {
        throw L.clear(), Qe.clear(), o;
      }
      return L.addInt16(s), L.add(Qe.flush()), L.addInt16(1), L.addInt16(n ? 1 : 0), L.flush(66);
    },
    "bind"
  ), kc = d.from([
    69,
    0,
    0,
    0,
    9,
    0,
    0,
    0,
    0,
    0
  ]), Oc = a((r) => {
    if (!r || !r.portal && !r.rows) return kc;
    let e = r.portal || "", t = r.rows || 0, n = d.byteLength(
      e
    ), i = 4 + n + 1 + 4, s = d.allocUnsafe(1 + i);
    return s[0] = 69, s.writeInt32BE(i, 1), s.write(e, 5, "utf-8"), s[n + 5] = 0, s.writeUInt32BE(t, s.length - 4), s;
  }, "execute"), Uc = a((r, e) => {
    let t = d.allocUnsafe(16);
    return t.writeInt32BE(
      16,
      0
    ), t.writeInt16BE(1234, 4), t.writeInt16BE(5678, 6), t.writeInt32BE(r, 8), t.writeInt32BE(e, 12), t;
  }, "cancel"), dn = a((r, e) => {
    let n = 4 + d.byteLength(e) + 1, i = d.allocUnsafe(1 + n);
    return i[0] = r, i.writeInt32BE(n, 1), i.write(e, 5, "utf-8"), i[n] = 0, i;
  }, "cstringMessage"), Dc = L.addCString("P").flush(68), Qc = L.addCString("S").flush(68), qc = a((r) => r.name ? dn(68, `${r.type}${r.name || ""}`) : r.type === "P" ? Dc : Qc, "describe"), Nc = a((r) => {
    let e = `${r.type}${r.name || ""}`;
    return dn(67, e);
  }, "close"), Wc = a((r) => L.add(r).flush(100), "copyData"), Hc = a((r) => dn(
    102,
    r
  ), "copyFail"), Ft = a((r) => d.from([r, 0, 0, 0, 4]), "codeOnlyBuffer"), jc = Ft(72), $c = Ft(83), Gc = Ft(88), Kc = Ft(99), Vc = {
    startup: _c,
    password: Ic,
    requestSsl: Tc,
    sendSASLInitialResponseMessage: Pc,
    sendSCRAMClientFinalMessage: Rc,
    query: Lc,
    parse: Bc,
    bind: Mc,
    execute: Oc,
    describe: qc,
    close: Nc,
    flush: a(() => jc, "flush"),
    sync: a(() => $c, "sync"),
    end: a(() => Gc, "end"),
    copyData: Wc,
    copyDone: a(() => Kc, "copyDone"),
    copyFail: Hc,
    cancel: Uc
  };
  Mt.serialize = Vc;
});
var Ys = T((kt) => {
  "use strict";
  h();
  Object.defineProperty(kt, "__esModule", { value: true });
  kt.BufferReader = void 0;
  var mn = class mn {
    static {
      __name(this, "mn");
    }
    constructor(e = 0) {
      this.offset = e, this.buffer = d.allocUnsafe(0), this.encoding = "utf-8";
    }
    setBuffer(e, t) {
      this.offset = e, this.buffer = t;
    }
    int16() {
      let e = this.buffer.readInt16BE(this.offset);
      return this.offset += 2, e;
    }
    byte() {
      let e = this.buffer[this.offset];
      return this.offset++, e;
    }
    int32() {
      let e = this.buffer.readInt32BE(
        this.offset
      );
      return this.offset += 4, e;
    }
    uint32() {
      let e = this.buffer.readUInt32BE(this.offset);
      return this.offset += 4, e;
    }
    string(e) {
      let t = this.buffer.toString(this.encoding, this.offset, this.offset + e);
      return this.offset += e, t;
    }
    cstring() {
      let e = this.offset, t = e;
      for (; this.buffer[t++]; ) ;
      return this.offset = t, this.buffer.toString(this.encoding, e, t - 1);
    }
    bytes(e) {
      let t = this.buffer.slice(this.offset, this.offset + e);
      return this.offset += e, t;
    }
  };
  a(mn, "BufferReader");
  var yn = mn;
  kt.BufferReader = yn;
});
var eo = T((Ot) => {
  "use strict";
  h();
  Object.defineProperty(Ot, "__esModule", { value: true });
  Ot.Parser = void 0;
  var F = ln(), zc = Ys(), wn = 1, Yc = 4, Zs = wn + Yc, Z = -1, gn = d.allocUnsafe(0), xn = class xn {
    static {
      __name(this, "xn");
    }
    constructor(e) {
      if (this.buffer = gn, this.bufferLength = 0, this.bufferOffset = 0, this.reader = new zc.BufferReader(), e?.mode === "binary") throw new Error(
        "Binary mode not supported yet"
      );
      this.mode = e?.mode || "text";
    }
    parse(e, t) {
      this.mergeBuffer(e);
      let n = this.bufferOffset + this.bufferLength, i = this.bufferOffset;
      for (; i + Zs <= n; ) {
        let s = this.buffer[i], o = this.buffer.readUInt32BE(i + wn), u = wn + o;
        if (u + i <= n) {
          let c = this.handlePacket(i + Zs, s, o, this.buffer);
          t(c), i += u;
        } else break;
      }
      i === n ? (this.buffer = gn, this.bufferLength = 0, this.bufferOffset = 0) : (this.bufferLength = n - i, this.bufferOffset = i);
    }
    mergeBuffer(e) {
      if (this.bufferLength > 0) {
        let t = this.bufferLength + e.byteLength;
        if (t + this.bufferOffset > this.buffer.byteLength) {
          let i;
          if (t <= this.buffer.byteLength && this.bufferOffset >= this.bufferLength) i = this.buffer;
          else {
            let s = this.buffer.byteLength * 2;
            for (; t >= s; ) s *= 2;
            i = d.allocUnsafe(s);
          }
          this.buffer.copy(i, 0, this.bufferOffset, this.bufferOffset + this.bufferLength), this.buffer = i, this.bufferOffset = 0;
        }
        e.copy(
          this.buffer,
          this.bufferOffset + this.bufferLength
        ), this.bufferLength = t;
      } else this.buffer = e, this.bufferOffset = 0, this.bufferLength = e.byteLength;
    }
    handlePacket(e, t, n, i) {
      let { reader: s } = this;
      s.setBuffer(e, i);
      let o;
      switch (t) {
        case 50:
          o = F.bindComplete;
          break;
        case 49:
          o = F.parseComplete;
          break;
        case 51:
          o = F.closeComplete;
          break;
        case 110:
          o = F.noData;
          break;
        case 115:
          o = F.portalSuspended;
          break;
        case 99:
          o = F.copyDone;
          break;
        case 87:
          o = F.replicationStart;
          break;
        case 73:
          o = F.emptyQuery;
          break;
        case 68:
          o = ol(s);
          break;
        case 67:
          o = Jc(s);
          break;
        case 90:
          o = Zc(s);
          break;
        case 65:
          o = rl(s);
          break;
        case 82:
          o = cl(s, n);
          break;
        case 83:
          o = al(s);
          break;
        case 75:
          o = ul(s);
          break;
        case 69:
          o = Js(s, "error");
          break;
        case 78:
          o = Js(s, "notice");
          break;
        case 84:
          o = nl(s);
          break;
        case 116:
          o = sl(s);
          break;
        case 71:
          o = el(
            s
          );
          break;
        case 72:
          o = tl(s);
          break;
        case 100:
          o = Xc(s, n);
          break;
        default:
          return new F.DatabaseError("received invalid response: " + t.toString(16), n, "error");
      }
      return s.setBuffer(0, gn), o.length = n, o;
    }
  };
  a(xn, "Parser");
  var bn = xn;
  Ot.Parser = bn;
  var Zc = a((r) => {
    let e = r.string(1);
    return new F.ReadyForQueryMessage(Z, e);
  }, "parseReadyForQueryMessage"), Jc = a((r) => {
    let e = r.cstring();
    return new F.CommandCompleteMessage(Z, e);
  }, "parseCommandCompleteMessage"), Xc = a((r, e) => {
    let t = r.bytes(e - 4);
    return new F.CopyDataMessage(Z, t);
  }, "parseCopyData"), el = a((r) => Xs(r, "copyInResponse"), "parseCopyInMessage"), tl = a((r) => Xs(r, "copyOutResponse"), "parseCopyOutMessage"), Xs = a((r, e) => {
    let t = r.byte() !== 0, n = r.int16(), i = new F.CopyResponse(Z, e, t, n);
    for (let s = 0; s < n; s++) i.columnTypes[s] = r.int16();
    return i;
  }, "parseCopyMessage"), rl = a((r) => {
    let e = r.int32(), t = r.cstring(), n = r.cstring();
    return new F.NotificationResponseMessage(Z, e, t, n);
  }, "parseNotificationMessage"), nl = a((r) => {
    let e = r.int16(), t = new F.RowDescriptionMessage(Z, e);
    for (let n = 0; n < e; n++) t.fields[n] = il(r);
    return t;
  }, "parseRowDescriptionMessage"), il = a((r) => {
    let e = r.cstring(), t = r.uint32(), n = r.int16(), i = r.uint32(), s = r.int16(), o = r.int32(), u = r.int16() === 0 ? "text" : "binary";
    return new F.Field(e, t, n, i, s, o, u);
  }, "parseField"), sl = a((r) => {
    let e = r.int16(), t = new F.ParameterDescriptionMessage(Z, e);
    for (let n = 0; n < e; n++) t.dataTypeIDs[n] = r.uint32();
    return t;
  }, "parseParameterDescriptionMessage"), ol = a((r) => {
    let e = r.int16(), t = new Array(e);
    for (let n = 0; n < e; n++) {
      let i = r.int32();
      t[n] = i === -1 ? null : r.string(i);
    }
    return new F.DataRowMessage(Z, t);
  }, "parseDataRowMessage"), al = a((r) => {
    let e = r.cstring(), t = r.cstring();
    return new F.ParameterStatusMessage(Z, e, t);
  }, "parseParameterStatusMessage"), ul = a((r) => {
    let e = r.int32(), t = r.int32();
    return new F.BackendKeyDataMessage(
      Z,
      e,
      t
    );
  }, "parseBackendKeyData"), cl = a((r, e) => {
    let t = r.int32(), n = { name: "authenticationOk", length: e };
    switch (t) {
      case 0:
        break;
      case 3:
        n.length === 8 && (n.name = "authenticationCleartextPassword");
        break;
      case 5:
        if (n.length === 12) {
          n.name = "authenticationMD5Password";
          let i = r.bytes(4);
          return new F.AuthenticationMD5Password(Z, i);
        }
        break;
      case 10:
        {
          n.name = "authenticationSASL", n.mechanisms = [];
          let i;
          do
            i = r.cstring(), i && n.mechanisms.push(i);
          while (i);
        }
        break;
      case 11:
        n.name = "authenticationSASLContinue", n.data = r.string(e - 8);
        break;
      case 12:
        n.name = "authenticationSASLFinal", n.data = r.string(e - 8);
        break;
      default:
        throw new Error("Unknown authenticationOk message type " + t);
    }
    return n;
  }, "parseAuthenticationResponse"), Js = a((r, e) => {
    let t = {}, n = r.string(1);
    for (; n !== "\0"; ) t[n] = r.cstring(), n = r.string(1);
    let i = t.M, s = e === "notice" ? new F.NoticeMessage(Z, i) : new F.DatabaseError(
      i,
      Z,
      e
    );
    return s.severity = t.S, s.code = t.C, s.detail = t.D, s.hint = t.H, s.position = t.P, s.internalPosition = t.p, s.internalQuery = t.q, s.where = t.W, s.schema = t.s, s.table = t.t, s.column = t.c, s.dataType = t.d, s.constraint = t.n, s.file = t.F, s.line = t.L, s.routine = t.R, s;
  }, "parseErrorMessage");
});
var vn = T((_e) => {
  "use strict";
  h();
  Object.defineProperty(_e, "__esModule", { value: true });
  _e.DatabaseError = _e.serialize = void 0;
  _e.parse = pl;
  var ll = ln();
  Object.defineProperty(_e, "DatabaseError", { enumerable: true, get: a(
    function() {
      return ll.DatabaseError;
    },
    "get"
  ) });
  var fl = zs();
  Object.defineProperty(_e, "serialize", {
    enumerable: true,
    get: a(function() {
      return fl.serialize;
    }, "get")
  });
  var hl = eo();
  function pl(r, e) {
    let t = new hl.Parser();
    return r.on("data", (n) => t.parse(n, e)), new Promise((n) => r.on("end", () => n()));
  }
  __name(pl, "pl");
  a(pl, "parse");
});
var to = {};
se(to, { connect: /* @__PURE__ */ __name(() => dl, "connect") });
function dl({ socket: r, servername: e }) {
  return r.startTls(e), r;
}
__name(dl, "dl");
var ro = K(
  () => {
    "use strict";
    h();
    a(dl, "connect");
  }
);
var An = T((qp, so) => {
  "use strict";
  h();
  var no = (Ge(), O(Ti)), yl = ve().EventEmitter, { parse: ml, serialize: D } = vn(), io = D.flush(), gl = D.sync(), wl = D.end(), En = class En extends yl {
    static {
      __name(this, "En");
    }
    constructor(e) {
      super(), e = e || {}, this.stream = e.stream || new no.Socket(), this._keepAlive = e.keepAlive, this._keepAliveInitialDelayMillis = e.keepAliveInitialDelayMillis, this.lastBuffer = false, this.parsedStatements = {}, this.ssl = e.ssl || false, this._ending = false, this._emitMessage = false;
      var t = this;
      this.on("newListener", function(n) {
        n === "message" && (t._emitMessage = true);
      });
    }
    connect(e, t) {
      var n = this;
      this._connecting = true, this.stream.setNoDelay(true), this.stream.connect(e, t), this.stream.once("connect", function() {
        n._keepAlive && n.stream.setKeepAlive(true, n._keepAliveInitialDelayMillis), n.emit("connect");
      });
      let i = a(function(s) {
        n._ending && (s.code === "ECONNRESET" || s.code === "EPIPE") || n.emit("error", s);
      }, "reportStreamError");
      if (this.stream.on("error", i), this.stream.on("close", function() {
        n.emit("end");
      }), !this.ssl) return this.attachListeners(
        this.stream
      );
      this.stream.once("data", function(s) {
        var o = s.toString("utf8");
        switch (o) {
          case "S":
            break;
          case "N":
            return n.stream.end(), n.emit("error", new Error("The server does not support SSL connections"));
          default:
            return n.stream.end(), n.emit("error", new Error("There was an error establishing an SSL connection"));
        }
        var u = (ro(), O(to));
        let c = { socket: n.stream };
        n.ssl !== true && (Object.assign(c, n.ssl), "key" in n.ssl && (c.key = n.ssl.key)), no.isIP(t) === 0 && (c.servername = t);
        try {
          n.stream = u.connect(c);
        } catch (l) {
          return n.emit(
            "error",
            l
          );
        }
        n.attachListeners(n.stream), n.stream.on("error", i), n.emit("sslconnect");
      });
    }
    attachListeners(e) {
      e.on(
        "end",
        () => {
          this.emit("end");
        }
      ), ml(e, (t) => {
        var n = t.name === "error" ? "errorMessage" : t.name;
        this._emitMessage && this.emit("message", t), this.emit(n, t);
      });
    }
    requestSsl() {
      this.stream.write(D.requestSsl());
    }
    startup(e) {
      this.stream.write(D.startup(e));
    }
    cancel(e, t) {
      this._send(D.cancel(e, t));
    }
    password(e) {
      this._send(D.password(e));
    }
    sendSASLInitialResponseMessage(e, t) {
      this._send(D.sendSASLInitialResponseMessage(e, t));
    }
    sendSCRAMClientFinalMessage(e) {
      this._send(D.sendSCRAMClientFinalMessage(
        e
      ));
    }
    _send(e) {
      return this.stream.writable ? this.stream.write(e) : false;
    }
    query(e) {
      this._send(D.query(e));
    }
    parse(e) {
      this._send(D.parse(e));
    }
    bind(e) {
      this._send(D.bind(e));
    }
    execute(e) {
      this._send(D.execute(e));
    }
    flush() {
      this.stream.writable && this.stream.write(io);
    }
    sync() {
      this._ending = true, this._send(io), this._send(gl);
    }
    ref() {
      this.stream.ref();
    }
    unref() {
      this.stream.unref();
    }
    end() {
      if (this._ending = true, !this._connecting || !this.stream.writable) {
        this.stream.end();
        return;
      }
      return this.stream.write(wl, () => {
        this.stream.end();
      });
    }
    close(e) {
      this._send(D.close(e));
    }
    describe(e) {
      this._send(D.describe(e));
    }
    sendCopyFromChunk(e) {
      this._send(D.copyData(e));
    }
    endCopyFrom() {
      this._send(D.copyDone());
    }
    sendCopyFail(e) {
      this._send(D.copyFail(e));
    }
  };
  a(En, "Connection");
  var Sn = En;
  so.exports = Sn;
});
var uo = T((jp, ao) => {
  "use strict";
  h();
  var bl = ve().EventEmitter, Hp = (it(), O(nt)), xl = rt(), Cn = xs(), vl = Ls(), Sl = _t(), El = Lt(), oo = Gs(), Al = tt(), Cl = An(), _n = class _n extends bl {
    static {
      __name(this, "_n");
    }
    constructor(e) {
      super(), this.connectionParameters = new El(e), this.user = this.connectionParameters.user, this.database = this.connectionParameters.database, this.port = this.connectionParameters.port, this.host = this.connectionParameters.host, Object.defineProperty(
        this,
        "password",
        { configurable: true, enumerable: false, writable: true, value: this.connectionParameters.password }
      ), this.replication = this.connectionParameters.replication;
      var t = e || {};
      this._Promise = t.Promise || b.Promise, this._types = new Sl(t.types), this._ending = false, this._connecting = false, this._connected = false, this._connectionError = false, this._queryable = true, this.connection = t.connection || new Cl({ stream: t.stream, ssl: this.connectionParameters.ssl, keepAlive: t.keepAlive || false, keepAliveInitialDelayMillis: t.keepAliveInitialDelayMillis || 0, encoding: this.connectionParameters.client_encoding || "utf8" }), this.queryQueue = [], this.binary = t.binary || Al.binary, this.processID = null, this.secretKey = null, this.ssl = this.connectionParameters.ssl || false, this.ssl && this.ssl.key && Object.defineProperty(this.ssl, "key", { enumerable: false }), this._connectionTimeoutMillis = t.connectionTimeoutMillis || 0;
    }
    _errorAllQueries(e) {
      let t = a((n) => {
        y.nextTick(() => {
          n.handleError(e, this.connection);
        });
      }, "enqueueError");
      this.activeQuery && (t(this.activeQuery), this.activeQuery = null), this.queryQueue.forEach(t), this.queryQueue.length = 0;
    }
    _connect(e) {
      var t = this, n = this.connection;
      if (this._connectionCallback = e, this._connecting || this._connected) {
        let i = new Error("Client has already been connected. You cannot reuse a client.");
        y.nextTick(
          () => {
            e(i);
          }
        );
        return;
      }
      this._connecting = true, this.connectionTimeoutHandle, this._connectionTimeoutMillis > 0 && (this.connectionTimeoutHandle = setTimeout(() => {
        n._ending = true, n.stream.destroy(new Error("timeout expired"));
      }, this._connectionTimeoutMillis)), this.host && this.host.indexOf("/") === 0 ? n.connect(this.host + "/.s.PGSQL." + this.port) : n.connect(this.port, this.host), n.on("connect", function() {
        t.ssl ? n.requestSsl() : n.startup(t.getStartupConf());
      }), n.on("sslconnect", function() {
        n.startup(t.getStartupConf());
      }), this._attachListeners(
        n
      ), n.once("end", () => {
        let i = this._ending ? new Error("Connection terminated") : new Error("Connection terminated unexpectedly");
        clearTimeout(this.connectionTimeoutHandle), this._errorAllQueries(i), this._ending || (this._connecting && !this._connectionError ? this._connectionCallback ? this._connectionCallback(i) : this._handleErrorEvent(i) : this._connectionError || this._handleErrorEvent(i)), y.nextTick(() => {
          this.emit("end");
        });
      });
    }
    connect(e) {
      if (e) {
        this._connect(e);
        return;
      }
      return new this._Promise((t, n) => {
        this._connect((i) => {
          i ? n(i) : t();
        });
      });
    }
    _attachListeners(e) {
      e.on("authenticationCleartextPassword", this._handleAuthCleartextPassword.bind(this)), e.on("authenticationMD5Password", this._handleAuthMD5Password.bind(this)), e.on("authenticationSASL", this._handleAuthSASL.bind(this)), e.on("authenticationSASLContinue", this._handleAuthSASLContinue.bind(this)), e.on("authenticationSASLFinal", this._handleAuthSASLFinal.bind(this)), e.on("backendKeyData", this._handleBackendKeyData.bind(this)), e.on("error", this._handleErrorEvent.bind(this)), e.on("errorMessage", this._handleErrorMessage.bind(this)), e.on("readyForQuery", this._handleReadyForQuery.bind(this)), e.on("notice", this._handleNotice.bind(this)), e.on("rowDescription", this._handleRowDescription.bind(this)), e.on("dataRow", this._handleDataRow.bind(this)), e.on("portalSuspended", this._handlePortalSuspended.bind(
        this
      )), e.on("emptyQuery", this._handleEmptyQuery.bind(this)), e.on("commandComplete", this._handleCommandComplete.bind(this)), e.on("parseComplete", this._handleParseComplete.bind(this)), e.on("copyInResponse", this._handleCopyInResponse.bind(this)), e.on("copyData", this._handleCopyData.bind(this)), e.on("notification", this._handleNotification.bind(this));
    }
    _checkPgPass(e) {
      let t = this.connection;
      typeof this.password == "function" ? this._Promise.resolve().then(() => this.password()).then((n) => {
        if (n !== void 0) {
          if (typeof n != "string") {
            t.emit("error", new TypeError(
              "Password must be a string"
            ));
            return;
          }
          this.connectionParameters.password = this.password = n;
        } else this.connectionParameters.password = this.password = null;
        e();
      }).catch((n) => {
        t.emit("error", n);
      }) : this.password !== null ? e() : vl(
        this.connectionParameters,
        (n) => {
          n !== void 0 && (this.connectionParameters.password = this.password = n), e();
        }
      );
    }
    _handleAuthCleartextPassword(e) {
      this._checkPgPass(() => {
        this.connection.password(this.password);
      });
    }
    _handleAuthMD5Password(e) {
      this._checkPgPass(
        () => {
          let t = xl.postgresMd5PasswordHash(this.user, this.password, e.salt);
          this.connection.password(t);
        }
      );
    }
    _handleAuthSASL(e) {
      this._checkPgPass(() => {
        this.saslSession = Cn.startSession(e.mechanisms), this.connection.sendSASLInitialResponseMessage(
          this.saslSession.mechanism,
          this.saslSession.response
        );
      });
    }
    _handleAuthSASLContinue(e) {
      Cn.continueSession(
        this.saslSession,
        this.password,
        e.data
      ), this.connection.sendSCRAMClientFinalMessage(this.saslSession.response);
    }
    _handleAuthSASLFinal(e) {
      Cn.finalizeSession(this.saslSession, e.data), this.saslSession = null;
    }
    _handleBackendKeyData(e) {
      this.processID = e.processID, this.secretKey = e.secretKey;
    }
    _handleReadyForQuery(e) {
      this._connecting && (this._connecting = false, this._connected = true, clearTimeout(this.connectionTimeoutHandle), this._connectionCallback && (this._connectionCallback(null, this), this._connectionCallback = null), this.emit("connect"));
      let { activeQuery: t } = this;
      this.activeQuery = null, this.readyForQuery = true, t && t.handleReadyForQuery(this.connection), this._pulseQueryQueue();
    }
    _handleErrorWhileConnecting(e) {
      if (!this._connectionError) {
        if (this._connectionError = true, clearTimeout(this.connectionTimeoutHandle), this._connectionCallback) return this._connectionCallback(e);
        this.emit("error", e);
      }
    }
    _handleErrorEvent(e) {
      if (this._connecting) return this._handleErrorWhileConnecting(e);
      this._queryable = false, this._errorAllQueries(e), this.emit("error", e);
    }
    _handleErrorMessage(e) {
      if (this._connecting) return this._handleErrorWhileConnecting(e);
      let t = this.activeQuery;
      if (!t) {
        this._handleErrorEvent(e);
        return;
      }
      this.activeQuery = null, t.handleError(
        e,
        this.connection
      );
    }
    _handleRowDescription(e) {
      this.activeQuery.handleRowDescription(e);
    }
    _handleDataRow(e) {
      this.activeQuery.handleDataRow(e);
    }
    _handlePortalSuspended(e) {
      this.activeQuery.handlePortalSuspended(this.connection);
    }
    _handleEmptyQuery(e) {
      this.activeQuery.handleEmptyQuery(this.connection);
    }
    _handleCommandComplete(e) {
      this.activeQuery.handleCommandComplete(e, this.connection);
    }
    _handleParseComplete(e) {
      this.activeQuery.name && (this.connection.parsedStatements[this.activeQuery.name] = this.activeQuery.text);
    }
    _handleCopyInResponse(e) {
      this.activeQuery.handleCopyInResponse(this.connection);
    }
    _handleCopyData(e) {
      this.activeQuery.handleCopyData(
        e,
        this.connection
      );
    }
    _handleNotification(e) {
      this.emit("notification", e);
    }
    _handleNotice(e) {
      this.emit("notice", e);
    }
    getStartupConf() {
      var e = this.connectionParameters, t = { user: e.user, database: e.database }, n = e.application_name || e.fallback_application_name;
      return n && (t.application_name = n), e.replication && (t.replication = "" + e.replication), e.statement_timeout && (t.statement_timeout = String(parseInt(e.statement_timeout, 10))), e.lock_timeout && (t.lock_timeout = String(parseInt(e.lock_timeout, 10))), e.idle_in_transaction_session_timeout && (t.idle_in_transaction_session_timeout = String(parseInt(e.idle_in_transaction_session_timeout, 10))), e.options && (t.options = e.options), t;
    }
    cancel(e, t) {
      if (e.activeQuery === t) {
        var n = this.connection;
        this.host && this.host.indexOf("/") === 0 ? n.connect(this.host + "/.s.PGSQL." + this.port) : n.connect(this.port, this.host), n.on("connect", function() {
          n.cancel(
            e.processID,
            e.secretKey
          );
        });
      } else e.queryQueue.indexOf(t) !== -1 && e.queryQueue.splice(e.queryQueue.indexOf(t), 1);
    }
    setTypeParser(e, t, n) {
      return this._types.setTypeParser(e, t, n);
    }
    getTypeParser(e, t) {
      return this._types.getTypeParser(e, t);
    }
    escapeIdentifier(e) {
      return '"' + e.replace(/"/g, '""') + '"';
    }
    escapeLiteral(e) {
      for (var t = false, n = "'", i = 0; i < e.length; i++) {
        var s = e[i];
        s === "'" ? n += s + s : s === "\\" ? (n += s + s, t = true) : n += s;
      }
      return n += "'", t === true && (n = " E" + n), n;
    }
    _pulseQueryQueue() {
      if (this.readyForQuery === true) if (this.activeQuery = this.queryQueue.shift(), this.activeQuery) {
        this.readyForQuery = false, this.hasExecuted = true;
        let e = this.activeQuery.submit(this.connection);
        e && y.nextTick(() => {
          this.activeQuery.handleError(e, this.connection), this.readyForQuery = true, this._pulseQueryQueue();
        });
      } else this.hasExecuted && (this.activeQuery = null, this.emit("drain"));
    }
    query(e, t, n) {
      var i, s, o, u, c;
      if (e == null) throw new TypeError(
        "Client was passed a null or undefined query"
      );
      return typeof e.submit == "function" ? (o = e.query_timeout || this.connectionParameters.query_timeout, s = i = e, typeof t == "function" && (i.callback = i.callback || t)) : (o = this.connectionParameters.query_timeout, i = new oo(e, t, n), i.callback || (s = new this._Promise((l, f) => {
        i.callback = (m, g) => m ? f(m) : l(g);
      }))), o && (c = i.callback, u = setTimeout(() => {
        var l = new Error("Query read timeout");
        y.nextTick(
          () => {
            i.handleError(l, this.connection);
          }
        ), c(l), i.callback = () => {
        };
        var f = this.queryQueue.indexOf(i);
        f > -1 && this.queryQueue.splice(f, 1), this._pulseQueryQueue();
      }, o), i.callback = (l, f) => {
        clearTimeout(u), c(l, f);
      }), this.binary && !i.binary && (i.binary = true), i._result && !i._result._types && (i._result._types = this._types), this._queryable ? this._ending ? (y.nextTick(() => {
        i.handleError(new Error("Client was closed and is not queryable"), this.connection);
      }), s) : (this.queryQueue.push(i), this._pulseQueryQueue(), s) : (y.nextTick(() => {
        i.handleError(new Error("Client has encountered a connection error and is not queryable"), this.connection);
      }), s);
    }
    ref() {
      this.connection.ref();
    }
    unref() {
      this.connection.unref();
    }
    end(e) {
      if (this._ending = true, !this.connection._connecting) if (e) e();
      else return this._Promise.resolve();
      if (this.activeQuery || !this._queryable ? this.connection.stream.destroy() : this.connection.end(), e) this.connection.once("end", e);
      else return new this._Promise((t) => {
        this.connection.once("end", t);
      });
    }
  };
  a(_n, "Client");
  var Ut = _n;
  Ut.Query = oo;
  ao.exports = Ut;
});
var ho = T((Kp, fo) => {
  "use strict";
  h();
  var _l = ve().EventEmitter, co = a(function() {
  }, "NOOP"), lo = a((r, e) => {
    let t = r.findIndex(e);
    return t === -1 ? void 0 : r.splice(t, 1)[0];
  }, "removeWhere"), Pn = class Pn {
    static {
      __name(this, "Pn");
    }
    constructor(e, t, n) {
      this.client = e, this.idleListener = t, this.timeoutId = n;
    }
  };
  a(Pn, "IdleItem");
  var Tn = Pn, Rn = class Rn {
    static {
      __name(this, "Rn");
    }
    constructor(e) {
      this.callback = e;
    }
  };
  a(Rn, "PendingItem");
  var qe = Rn;
  function Tl() {
    throw new Error("Release called on client which has already been released to the pool.");
  }
  __name(Tl, "Tl");
  a(Tl, "throwOnDoubleRelease");
  function Dt(r, e) {
    if (e)
      return { callback: e, result: void 0 };
    let t, n, i = a(function(o, u) {
      o ? t(o) : n(u);
    }, "cb"), s = new r(function(o, u) {
      n = o, t = u;
    }).catch((o) => {
      throw Error.captureStackTrace(o), o;
    });
    return { callback: i, result: s };
  }
  __name(Dt, "Dt");
  a(Dt, "promisify");
  function Il(r, e) {
    return a(/* @__PURE__ */ __name(function t(n) {
      n.client = e, e.removeListener("error", t), e.on("error", () => {
        r.log(
          "additional client error after disconnection due to error",
          n
        );
      }), r._remove(e), r.emit("error", n, e);
    }, "t"), "idleListener");
  }
  __name(Il, "Il");
  a(Il, "makeIdleListener");
  var Ln = class Ln extends _l {
    static {
      __name(this, "Ln");
    }
    constructor(e, t) {
      super(), this.options = Object.assign({}, e), e != null && "password" in e && Object.defineProperty(this.options, "password", {
        configurable: true,
        enumerable: false,
        writable: true,
        value: e.password
      }), e != null && e.ssl && e.ssl.key && Object.defineProperty(this.options.ssl, "key", { enumerable: false }), this.options.max = this.options.max || this.options.poolSize || 10, this.options.min = this.options.min || 0, this.options.maxUses = this.options.maxUses || 1 / 0, this.options.allowExitOnIdle = this.options.allowExitOnIdle || false, this.options.maxLifetimeSeconds = this.options.maxLifetimeSeconds || 0, this.log = this.options.log || function() {
      }, this.Client = this.options.Client || t || ot().Client, this.Promise = this.options.Promise || b.Promise, typeof this.options.idleTimeoutMillis > "u" && (this.options.idleTimeoutMillis = 1e4), this._clients = [], this._idle = [], this._expired = /* @__PURE__ */ new WeakSet(), this._pendingQueue = [], this._endCallback = void 0, this.ending = false, this.ended = false;
    }
    _isFull() {
      return this._clients.length >= this.options.max;
    }
    _isAboveMin() {
      return this._clients.length > this.options.min;
    }
    _pulseQueue() {
      if (this.log("pulse queue"), this.ended) {
        this.log("pulse queue ended");
        return;
      }
      if (this.ending) {
        this.log("pulse queue on ending"), this._idle.length && this._idle.slice().map((t) => {
          this._remove(t.client);
        }), this._clients.length || (this.ended = true, this._endCallback());
        return;
      }
      if (!this._pendingQueue.length) {
        this.log("no queued requests");
        return;
      }
      if (!this._idle.length && this._isFull()) return;
      let e = this._pendingQueue.shift();
      if (this._idle.length) {
        let t = this._idle.pop();
        clearTimeout(
          t.timeoutId
        );
        let n = t.client;
        n.ref && n.ref();
        let i = t.idleListener;
        return this._acquireClient(n, e, i, false);
      }
      if (!this._isFull()) return this.newClient(e);
      throw new Error("unexpected condition");
    }
    _remove(e) {
      let t = lo(
        this._idle,
        (n) => n.client === e
      );
      t !== void 0 && clearTimeout(t.timeoutId), this._clients = this._clients.filter(
        (n) => n !== e
      ), e.end(), this.emit("remove", e);
    }
    connect(e) {
      if (this.ending) {
        let i = new Error("Cannot use a pool after calling end on the pool");
        return e ? e(i) : this.Promise.reject(i);
      }
      let t = Dt(this.Promise, e), n = t.result;
      if (this._isFull() || this._idle.length) {
        if (this._idle.length && y.nextTick(() => this._pulseQueue()), !this.options.connectionTimeoutMillis) return this._pendingQueue.push(new qe(t.callback)), n;
        let i = a((u, c, l) => {
          clearTimeout(o), t.callback(u, c, l);
        }, "queueCallback"), s = new qe(i), o = setTimeout(() => {
          lo(
            this._pendingQueue,
            (u) => u.callback === i
          ), s.timedOut = true, t.callback(new Error("timeout exceeded when trying to connect"));
        }, this.options.connectionTimeoutMillis);
        return o.unref && o.unref(), this._pendingQueue.push(s), n;
      }
      return this.newClient(new qe(t.callback)), n;
    }
    newClient(e) {
      let t = new this.Client(this.options);
      this._clients.push(
        t
      );
      let n = Il(this, t);
      this.log("checking client timeout");
      let i, s = false;
      this.options.connectionTimeoutMillis && (i = setTimeout(() => {
        this.log("ending client due to timeout"), s = true, t.connection ? t.connection.stream.destroy() : t.end();
      }, this.options.connectionTimeoutMillis)), this.log("connecting new client"), t.connect((o) => {
        if (i && clearTimeout(i), t.on("error", n), o) this.log("client failed to connect", o), this._clients = this._clients.filter((u) => u !== t), s && (o = new Error("Connection terminated due to connection timeout", { cause: o })), this._pulseQueue(), e.timedOut || e.callback(o, void 0, co);
        else {
          if (this.log("new client connected"), this.options.maxLifetimeSeconds !== 0) {
            let u = setTimeout(() => {
              this.log("ending client due to expired lifetime"), this._expired.add(t), this._idle.findIndex((l) => l.client === t) !== -1 && this._acquireClient(
                t,
                new qe((l, f, m) => m()),
                n,
                false
              );
            }, this.options.maxLifetimeSeconds * 1e3);
            u.unref(), t.once("end", () => clearTimeout(u));
          }
          return this._acquireClient(t, e, n, true);
        }
      });
    }
    _acquireClient(e, t, n, i) {
      i && this.emit("connect", e), this.emit("acquire", e), e.release = this._releaseOnce(e, n), e.removeListener("error", n), t.timedOut ? i && this.options.verify ? this.options.verify(e, e.release) : e.release() : i && this.options.verify ? this.options.verify(e, (s) => {
        if (s) return e.release(s), t.callback(s, void 0, co);
        t.callback(void 0, e, e.release);
      }) : t.callback(void 0, e, e.release);
    }
    _releaseOnce(e, t) {
      let n = false;
      return (i) => {
        n && Tl(), n = true, this._release(e, t, i);
      };
    }
    _release(e, t, n) {
      if (e.on("error", t), e._poolUseCount = (e._poolUseCount || 0) + 1, this.emit("release", n, e), n || this.ending || !e._queryable || e._ending || e._poolUseCount >= this.options.maxUses) {
        e._poolUseCount >= this.options.maxUses && this.log("remove expended client"), this._remove(e), this._pulseQueue();
        return;
      }
      if (this._expired.has(e)) {
        this.log("remove expired client"), this._expired.delete(e), this._remove(e), this._pulseQueue();
        return;
      }
      let s;
      this.options.idleTimeoutMillis && this._isAboveMin() && (s = setTimeout(() => {
        this.log("remove idle client"), this._remove(e);
      }, this.options.idleTimeoutMillis), this.options.allowExitOnIdle && s.unref()), this.options.allowExitOnIdle && e.unref(), this._idle.push(new Tn(
        e,
        t,
        s
      )), this._pulseQueue();
    }
    query(e, t, n) {
      if (typeof e == "function") {
        let s = Dt(this.Promise, e);
        return x(function() {
          return s.callback(new Error("Passing a function as the first parameter to pool.query is not supported"));
        }), s.result;
      }
      typeof t == "function" && (n = t, t = void 0);
      let i = Dt(this.Promise, n);
      return n = i.callback, this.connect((s, o) => {
        if (s) return n(s);
        let u = false, c = a((l) => {
          u || (u = true, o.release(l), n(l));
        }, "onError");
        o.once("error", c), this.log("dispatching query");
        try {
          o.query(e, t, (l, f) => {
            if (this.log("query dispatched"), o.removeListener(
              "error",
              c
            ), !u) return u = true, o.release(l), l ? n(l) : n(void 0, f);
          });
        } catch (l) {
          return o.release(l), n(l);
        }
      }), i.result;
    }
    end(e) {
      if (this.log("ending"), this.ending) {
        let n = new Error("Called end on pool more than once");
        return e ? e(n) : this.Promise.reject(n);
      }
      this.ending = true;
      let t = Dt(this.Promise, e);
      return this._endCallback = t.callback, this._pulseQueue(), t.result;
    }
    get waitingCount() {
      return this._pendingQueue.length;
    }
    get idleCount() {
      return this._idle.length;
    }
    get expiredCount() {
      return this._clients.reduce((e, t) => e + (this._expired.has(t) ? 1 : 0), 0);
    }
    get totalCount() {
      return this._clients.length;
    }
  };
  a(Ln, "Pool");
  var In = Ln;
  fo.exports = In;
});
var po = {};
se(po, { default: /* @__PURE__ */ __name(() => Pl, "default") });
var Pl;
var yo = K(() => {
  "use strict";
  h();
  Pl = {};
});
var mo = T((Zp, Rl) => {
  Rl.exports = { name: "pg", version: "8.8.0", description: "PostgreSQL client - pure javascript & libpq with the same API", keywords: [
    "database",
    "libpq",
    "pg",
    "postgre",
    "postgres",
    "postgresql",
    "rdbms"
  ], homepage: "https://github.com/brianc/node-postgres", repository: { type: "git", url: "git://github.com/brianc/node-postgres.git", directory: "packages/pg" }, author: "Brian Carlson <brian.m.carlson@gmail.com>", main: "./lib", dependencies: { "buffer-writer": "2.0.0", "packet-reader": "1.0.0", "pg-connection-string": "^2.5.0", "pg-pool": "^3.5.2", "pg-protocol": "^1.5.0", "pg-types": "^2.1.0", pgpass: "1.x" }, devDependencies: {
    async: "2.6.4",
    bluebird: "3.5.2",
    co: "4.6.0",
    "pg-copy-streams": "0.3.0"
  }, peerDependencies: { "pg-native": ">=3.0.1" }, peerDependenciesMeta: { "pg-native": { optional: true } }, scripts: { test: "make test-all" }, files: ["lib", "SPONSORS.md"], license: "MIT", engines: { node: ">= 8.0.0" }, gitHead: "c99fb2c127ddf8d712500db2c7b9a5491a178655" };
});
var bo = T((Jp, wo) => {
  "use strict";
  h();
  var go = ve().EventEmitter, Ll = (it(), O(nt)), Bn = rt(), Ne = wo.exports = function(r, e, t) {
    go.call(this), r = Bn.normalizeQueryConfig(r, e, t), this.text = r.text, this.values = r.values, this.name = r.name, this.callback = r.callback, this.state = "new", this._arrayMode = r.rowMode === "array", this._emitRowEvents = false, this.on("newListener", function(n) {
      n === "row" && (this._emitRowEvents = true);
    }.bind(this));
  };
  Ll.inherits(Ne, go);
  var Bl = { sqlState: "code", statementPosition: "position", messagePrimary: "message", context: "where", schemaName: "schema", tableName: "table", columnName: "column", dataTypeName: "dataType", constraintName: "constraint", sourceFile: "file", sourceLine: "line", sourceFunction: "routine" };
  Ne.prototype.handleError = function(r) {
    var e = this.native.pq.resultErrorFields();
    if (e) for (var t in e) {
      var n = Bl[t] || t;
      r[n] = e[t];
    }
    this.callback ? this.callback(r) : this.emit("error", r), this.state = "error";
  };
  Ne.prototype.then = function(r, e) {
    return this._getPromise().then(
      r,
      e
    );
  };
  Ne.prototype.catch = function(r) {
    return this._getPromise().catch(r);
  };
  Ne.prototype._getPromise = function() {
    return this._promise ? this._promise : (this._promise = new Promise(function(r, e) {
      this._once("end", r), this._once("error", e);
    }.bind(this)), this._promise);
  };
  Ne.prototype.submit = function(r) {
    this.state = "running";
    var e = this;
    this.native = r.native, r.native.arrayMode = this._arrayMode;
    var t = a(function(s, o, u) {
      if (r.native.arrayMode = false, x(function() {
        e.emit("_done");
      }), s) return e.handleError(s);
      e._emitRowEvents && (u.length > 1 ? o.forEach(
        (c, l) => {
          c.forEach((f) => {
            e.emit("row", f, u[l]);
          });
        }
      ) : o.forEach(function(c) {
        e.emit("row", c, u);
      })), e.state = "end", e.emit("end", u), e.callback && e.callback(null, u);
    }, "after");
    if (y.domain && (t = y.domain.bind(t)), this.name) {
      this.name.length > 63 && (console.error("Warning! Postgres only supports 63 characters for query names."), console.error("You supplied %s (%s)", this.name, this.name.length), console.error("This can cause conflicts and silent errors executing queries"));
      var n = (this.values || []).map(Bn.prepareValue);
      if (r.namedQueries[this.name]) {
        if (this.text && r.namedQueries[this.name] !== this.text) {
          let s = new Error(`Prepared statements must be unique - '${this.name}' was used for a different statement`);
          return t(s);
        }
        return r.native.execute(this.name, n, t);
      }
      return r.native.prepare(this.name, this.text, n.length, function(s) {
        return s ? t(s) : (r.namedQueries[e.name] = e.text, e.native.execute(e.name, n, t));
      });
    } else if (this.values) {
      if (!Array.isArray(
        this.values
      )) {
        let s = new Error("Query values must be an array");
        return t(s);
      }
      var i = this.values.map(Bn.prepareValue);
      r.native.query(this.text, i, t);
    } else r.native.query(this.text, t);
  };
});
var Eo = T((rd, So) => {
  "use strict";
  h();
  var Fl = (yo(), O(po)), Ml = _t(), td = mo(), xo = ve().EventEmitter, kl = (it(), O(nt)), Ol = Lt(), vo = bo(), Y = So.exports = function(r) {
    xo.call(this), r = r || {}, this._Promise = r.Promise || b.Promise, this._types = new Ml(r.types), this.native = new Fl({ types: this._types }), this._queryQueue = [], this._ending = false, this._connecting = false, this._connected = false, this._queryable = true;
    var e = this.connectionParameters = new Ol(r);
    this.user = e.user, Object.defineProperty(this, "password", { configurable: true, enumerable: false, writable: true, value: e.password }), this.database = e.database, this.host = e.host, this.port = e.port, this.namedQueries = {};
  };
  Y.Query = vo;
  kl.inherits(Y, xo);
  Y.prototype._errorAllQueries = function(r) {
    let e = a((t) => {
      y.nextTick(() => {
        t.native = this.native, t.handleError(r);
      });
    }, "enqueueError");
    this._hasActiveQuery() && (e(this._activeQuery), this._activeQuery = null), this._queryQueue.forEach(e), this._queryQueue.length = 0;
  };
  Y.prototype._connect = function(r) {
    var e = this;
    if (this._connecting) {
      y.nextTick(() => r(new Error("Client has already been connected. You cannot reuse a client.")));
      return;
    }
    this._connecting = true, this.connectionParameters.getLibpqConnectionString(function(t, n) {
      if (t) return r(t);
      e.native.connect(n, function(i) {
        if (i) return e.native.end(), r(i);
        e._connected = true, e.native.on("error", function(s) {
          e._queryable = false, e._errorAllQueries(s), e.emit("error", s);
        }), e.native.on("notification", function(s) {
          e.emit("notification", { channel: s.relname, payload: s.extra });
        }), e.emit("connect"), e._pulseQueryQueue(true), r();
      });
    });
  };
  Y.prototype.connect = function(r) {
    if (r) {
      this._connect(r);
      return;
    }
    return new this._Promise((e, t) => {
      this._connect((n) => {
        n ? t(n) : e();
      });
    });
  };
  Y.prototype.query = function(r, e, t) {
    var n, i, s, o, u;
    if (r == null) throw new TypeError("Client was passed a null or undefined query");
    if (typeof r.submit == "function") s = r.query_timeout || this.connectionParameters.query_timeout, i = n = r, typeof e == "function" && (r.callback = e);
    else if (s = this.connectionParameters.query_timeout, n = new vo(r, e, t), !n.callback) {
      let c, l;
      i = new this._Promise((f, m) => {
        c = f, l = m;
      }), n.callback = (f, m) => f ? l(f) : c(m);
    }
    return s && (u = n.callback, o = setTimeout(() => {
      var c = new Error(
        "Query read timeout"
      );
      y.nextTick(() => {
        n.handleError(c, this.connection);
      }), u(c), n.callback = () => {
      };
      var l = this._queryQueue.indexOf(n);
      l > -1 && this._queryQueue.splice(l, 1), this._pulseQueryQueue();
    }, s), n.callback = (c, l) => {
      clearTimeout(o), u(c, l);
    }), this._queryable ? this._ending ? (n.native = this.native, y.nextTick(() => {
      n.handleError(
        new Error("Client was closed and is not queryable")
      );
    }), i) : (this._queryQueue.push(n), this._pulseQueryQueue(), i) : (n.native = this.native, y.nextTick(() => {
      n.handleError(new Error("Client has encountered a connection error and is not queryable"));
    }), i);
  };
  Y.prototype.end = function(r) {
    var e = this;
    this._ending = true, this._connected || this.once("connect", this.end.bind(this, r));
    var t;
    return r || (t = new this._Promise(function(n, i) {
      r = a((s) => s ? i(s) : n(), "cb");
    })), this.native.end(function() {
      e._errorAllQueries(new Error("Connection terminated")), y.nextTick(() => {
        e.emit("end"), r && r();
      });
    }), t;
  };
  Y.prototype._hasActiveQuery = function() {
    return this._activeQuery && this._activeQuery.state !== "error" && this._activeQuery.state !== "end";
  };
  Y.prototype._pulseQueryQueue = function(r) {
    if (this._connected && !this._hasActiveQuery()) {
      var e = this._queryQueue.shift();
      if (!e) {
        r || this.emit("drain");
        return;
      }
      this._activeQuery = e, e.submit(this);
      var t = this;
      e.once("_done", function() {
        t._pulseQueryQueue();
      });
    }
  };
  Y.prototype.cancel = function(r) {
    this._activeQuery === r ? this.native.cancel(function() {
    }) : this._queryQueue.indexOf(r) !== -1 && this._queryQueue.splice(this._queryQueue.indexOf(r), 1);
  };
  Y.prototype.ref = function() {
  };
  Y.prototype.unref = function() {
  };
  Y.prototype.setTypeParser = function(r, e, t) {
    return this._types.setTypeParser(
      r,
      e,
      t
    );
  };
  Y.prototype.getTypeParser = function(r, e) {
    return this._types.getTypeParser(r, e);
  };
});
var Fn = T((sd, Ao) => {
  "use strict";
  h();
  Ao.exports = Eo();
});
var ot = T((ad, at) => {
  "use strict";
  h();
  var Ul = uo(), Dl = tt(), Ql = An(), ql = ho(), { DatabaseError: Nl } = vn(), Wl = a(
    (r) => {
      var e;
      return e = class extends ql {
        static {
          __name(this, "e");
        }
        constructor(n) {
          super(n, r);
        }
      }, a(e, "BoundPool"), e;
    },
    "poolFactory"
  ), Mn = a(
    function(r) {
      this.defaults = Dl, this.Client = r, this.Query = this.Client.Query, this.Pool = Wl(this.Client), this._pools = [], this.Connection = Ql, this.types = Je(), this.DatabaseError = Nl;
    },
    "PG"
  );
  typeof y.env.NODE_PG_FORCE_NATIVE < "u" ? at.exports = new Mn(Fn()) : (at.exports = new Mn(Ul), Object.defineProperty(at.exports, "native", {
    configurable: true,
    enumerable: false,
    get() {
      var r = null;
      try {
        r = new Mn(Fn());
      } catch (e) {
        if (e.code !== "MODULE_NOT_FOUND") throw e;
      }
      return Object.defineProperty(at.exports, "native", { value: r }), r;
    }
  }));
});
h();
h();
h();
var da = Object.defineProperty;
var ya = Object.defineProperties;
var ma = Object.getOwnPropertyDescriptors;
var oi = Object.getOwnPropertySymbols;
var ga = Object.prototype.hasOwnProperty;
var wa = Object.prototype.propertyIsEnumerable;
var ai = a(
  (r, e, t) => e in r ? da(r, e, { enumerable: true, configurable: true, writable: true, value: t }) : r[e] = t,
  "__defNormalProp"
);
var ba = a((r, e) => {
  for (var t in e || (e = {})) ga.call(e, t) && ai(r, t, e[t]);
  if (oi) for (var t of oi(e)) wa.call(e, t) && ai(r, t, e[t]);
  return r;
}, "__spreadValues");
var xa = a((r, e) => ya(r, ma(e)), "__spreadProps");
var va = 1008e3;
var ui = new Uint8Array(
  new Uint16Array([258]).buffer
)[0] === 2;
var Sa = new TextDecoder();
var Yt = new TextEncoder();
var pt = Yt.encode("0123456789abcdef");
var dt = Yt.encode("0123456789ABCDEF");
var Ea = Yt.encode("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/");
var ci = Ea.slice();
ci[62] = 45;
ci[63] = 95;
var He;
var yt;
function Aa(r, { alphabet: e, scratchArr: t } = {}) {
  if (!He) if (He = new Uint16Array(256), yt = new Uint16Array(256), ui) for (let S = 0; S < 256; S++) He[S] = pt[S & 15] << 8 | pt[S >>> 4], yt[S] = dt[S & 15] << 8 | dt[S >>> 4];
  else for (let S = 0; S < 256; S++) He[S] = pt[S & 15] | pt[S >>> 4] << 8, yt[S] = dt[S & 15] | dt[S >>> 4] << 8;
  r.byteOffset % 4 !== 0 && (r = new Uint8Array(r));
  let n = r.length, i = n >>> 1, s = n >>> 2, o = t || new Uint16Array(n), u = new Uint32Array(
    r.buffer,
    r.byteOffset,
    s
  ), c = new Uint32Array(o.buffer, o.byteOffset, i), l = e === "upper" ? yt : He, f = 0, m = 0, g;
  if (ui)
    for (; f < s; ) g = u[f++], c[m++] = l[g >>> 8 & 255] << 16 | l[g & 255], c[m++] = l[g >>> 24] << 16 | l[g >>> 16 & 255];
  else for (; f < s; )
    g = u[f++], c[m++] = l[g >>> 24] << 16 | l[g >>> 16 & 255], c[m++] = l[g >>> 8 & 255] << 16 | l[g & 255];
  for (f <<= 2; f < n; ) o[f] = l[r[f++]];
  return Sa.decode(o.subarray(0, n));
}
__name(Aa, "Aa");
a(Aa, "_toHex");
function Ca(r, e = {}) {
  let t = "", n = r.length, i = va >>> 1, s = Math.ceil(n / i), o = new Uint16Array(s > 1 ? i : n), u = xa(ba({}, e), { scratchArr: o });
  for (let c = 0; c < s; c++) {
    let l = c * i, f = l + i;
    t += Aa(r.subarray(l, f), u);
  }
  return t;
}
__name(Ca, "Ca");
a(Ca, "_toHexChunked");
function li(r, e = {}) {
  return e.alphabet !== "upper" && typeof r.toHex == "function" ? r.toHex() : Ca(r, e);
}
__name(li, "li");
a(li, "toHex");
h();
h();
var Zt = class Zt2 {
  static {
    __name(this, "Zt");
  }
  constructor(e, t, n) {
    E(this, "execute", e);
    E(this, "queryData", t);
    E(this, "opts", n);
  }
  then(e, t) {
    return this.execute(this.queryData, this.opts).then(e, t);
  }
  catch(e) {
    return this.execute(
      this.queryData,
      this.opts
    ).catch(e);
  }
  finally(e) {
    return this.execute(this.queryData, this.opts).finally(e);
  }
};
a(Zt, "NeonQueryPromise");
var xe = Zt;
var mt = class mt2 {
  static {
    __name(this, "mt");
  }
  constructor(e, t) {
    E(this, "strings", e);
    E(this, "values", t);
  }
  toParameterizedQuery(e = {
    query: "",
    params: []
  }) {
    let { strings: t, values: n } = this;
    for (let i = 0, s = t.length; i < s; i++) if (e.query += t[i], i < n.length) {
      let o = n[i];
      if (o instanceof $e) e.query += o.sql;
      else if (o instanceof xe) if (o.queryData instanceof mt2) o.queryData.toParameterizedQuery(e);
      else {
        if (o.queryData.params?.length) throw new Error("This query is not composable");
        e.query += o.queryData.query;
      }
      else {
        let { params: u } = e;
        u.push(o), e.query += "$" + u.length, (o instanceof d || ArrayBuffer.isView(o)) && (e.query += "::bytea");
      }
    }
    return e;
  }
};
a(mt, "SqlTemplate");
var je = mt;
var Jt = class Jt2 {
  static {
    __name(this, "Jt");
  }
  constructor(e) {
    E(this, "sql", e);
  }
};
a(Jt, "UnsafeRawSql");
var $e = Jt;
h();
function gt() {
  typeof window < "u" && typeof document < "u" && typeof console < "u" && typeof console.warn == "function" && console.warn(`          
        ************************************************************
        *                                                          *
        *  WARNING: Running SQL directly from the browser can have *
        *  security implications. Even if your database is         *
        *  protected by Row-Level Security (RLS), use it at your   *
        *  own risk. This approach is great for fast prototyping,  *
        *  but ensure proper safeguards are in place to prevent    *
        *  misuse or execution of expensive SQL queries by your    *
        *  end users.                                              *
        *                                                          *
        *  If you've assessed the risks, suppress this message     *
        *  using the disableWarningInBrowsers configuration        *
        *  parameter.                                              *
        *                                                          *
        ************************************************************`);
}
__name(gt, "gt");
a(gt, "warnIfBrowser");
h();
h();
var wt = class wt2 extends Error {
  static {
    __name(this, "wt");
  }
  constructor(t) {
    super(t);
    E(this, "name", "NeonDbError");
    E(this, "severity");
    E(this, "code");
    E(this, "detail");
    E(this, "hint");
    E(this, "position");
    E(this, "internalPosition");
    E(
      this,
      "internalQuery"
    );
    E(this, "where");
    E(this, "schema");
    E(this, "table");
    E(this, "column");
    E(this, "dataType");
    E(this, "constraint");
    E(this, "file");
    E(this, "line");
    E(this, "routine");
    E(this, "sourceError");
    "captureStackTrace" in Error && typeof Error.captureStackTrace == "function" && Error.captureStackTrace(this, wt2);
  }
};
a(
  wt,
  "NeonDbError"
);
var N = wt;
var fi = ["severity", "code", "detail", "hint", "position", "internalPosition", "internalQuery", "where", "schema", "table", "column", "dataType", "constraint", "file", "line", "routine"];
function hi(r, e) {
  let t, n;
  try {
    t = new URL(r).protocol, n = new URL("http:" + r.slice(t.length));
  } catch {
    throw new N(
      `Database connection string provided to neon() is not a valid URL (connection string: ${r})`
    );
  }
  let {
    username: i,
    hostname: s,
    pathname: o
  } = n;
  if (t !== "postgres:" && t !== "postgresql:" || e && (!i || !s || s === "-" || !o || o === "/")) throw new N(
    "Wrong URL scheme or missing user, host or database in connection parameters"
  );
  return n;
}
__name(hi, "hi");
a(hi, "URLFromPgConnectionString");
function _a(r) {
  return "postgresql:" + r.href.slice(r.protocol.length);
}
__name(_a, "_a");
a(_a, "pgConnectionStringFromURL");
var Ta = ["connectionString", "user", "username", "password", "host", "hostname", "port", "database"];
var Ia = { database: "pathname", user: "username", host: "hostname" };
function pi(...r) {
  let e = {};
  for (let t of r) e = t.connectionString !== void 0 ? t : { ...e, ...t };
  return e;
}
__name(pi, "pi");
a(pi, "mergeConnectionParams");
async function di(r = "postgresql://-", e = {}, t = {}) {
  if (e.connectionString !== void 0 && (r = e.connectionString), typeof r == "function" && (r = await r()), typeof r != "string") throw new N("Connection string must be a string or a function resolving to one");
  if (e.user !== void 0 && e.username !== void 0) throw new N("Please specify one only of user and username");
  if (e.host !== void 0 && e.hostname !== void 0) throw new N("Please specify one only of host and hostname");
  let n = hi(r, false);
  await Promise.all(Ta.map(async (u) => {
    if (u === "connectionString") return;
    let c = e[u];
    if (typeof c == "function" && (c = await c()), c === void 0) return;
    if (typeof c != "string" && !(u === "port" && typeof c == "number")) {
      let f = u === "port" ? " or a number" : "";
      throw new N(`Connection parameter "${u}" must be a string${f} or a function resolving to one`);
    }
    let l = Ia[u] ?? u;
    n[l] = c;
  }));
  let { searchParams: i } = n;
  for (let u in t) i.has(u) || i.append(u, t[u]);
  let s = _a(n), o = hi(s, true);
  return { resolvedConnectionString: s, resolvedURL: o };
}
__name(di, "di");
a(di, "resolveConnectionParams");
Ge();
h();
var vt = "pkg:npm/%40neondatabase/serverless@1.2.2";
var ps = we(_t());
var ds = we(rt());
var cs = "transaction() expects an array of queries, or a function returning an array of queries";
function Wu(r) {
  return r instanceof d ? "\\x" + li(r) : r;
}
__name(Wu, "Wu");
a(Wu, "encodeBuffersAsBytea");
function ls(r) {
  return typeof r != "string" ? r : String.prototype.toWellFormed ? r.toWellFormed() : r.replace(
    /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF]|[\uDC00-\uDFFF]/g,
    (e) => e.length === 2 ? e : "\uFFFD"
  );
}
__name(ls, "ls");
a(ls, "stringToWellFormed");
function fs(r) {
  let { query: e, params: t } = r instanceof je ? r.toParameterizedQuery() : r;
  return { query: ls(e), params: t.map((n) => Wu(ls((0, ds.prepareValue)(n)))) };
}
__name(fs, "fs");
a(
  fs,
  "prepareQuery"
);
function ys(r, e = {}) {
  typeof r != "string" && (e = r ?? {}, r = void 0);
  let {
    arrayMode: t,
    fullResults: n,
    fetchOptions: i,
    isolationLevel: s,
    readOnly: o,
    deferrable: u,
    authToken: c,
    disableWarningInBrowsers: l
  } = e;
  function f(g, ...w) {
    if (!(Array.isArray(g) && Array.isArray(g.raw) && Array.isArray(w))) throw new Error('This function can now be called only as a tagged-template function: sql`SELECT ${value}`, not sql("SELECT $1", [value], options). For a conventional function call with value placeholders ($1, $2, etc.), use sql.query("SELECT $1", [value], options).');
    return new xe(m, new je(g, w));
  }
  __name(f, "f");
  a(f, "templateFn"), f.query = (g, w, S) => new xe(
    m,
    { query: g, params: w ?? [] },
    S
  ), f.unsafe = (g) => new $e(g), f.transaction = async (g, w) => {
    if (typeof g == "function" && (g = g(f)), !Array.isArray(g)) throw new Error(cs);
    g.forEach((Q) => {
      if (!(Q instanceof xe)) throw new Error(cs);
    });
    let S = g.map((Q) => Q.queryData), k = g.map((Q) => Q.opts ?? {});
    return m(S, k, w);
  };
  async function m(g, w, S) {
    let {
      fetchEndpoint: k,
      fetchFunction: Q
    } = de, he = Array.isArray(g) ? { queries: g.map((G) => fs(G)) } : fs(g), I = i ?? {}, C = t ?? false, re = n ?? false, ne = s, j = o, oe = u;
    S !== void 0 && (S.fetchOptions !== void 0 && (I = { ...I, ...S.fetchOptions }), S.arrayMode !== void 0 && (C = S.arrayMode), S.fullResults !== void 0 && (re = S.fullResults), S.isolationLevel !== void 0 && (ne = S.isolationLevel), S.readOnly !== void 0 && (j = S.readOnly), S.deferrable !== void 0 && (oe = S.deferrable)), w !== void 0 && !Array.isArray(
      w
    ) && w.fetchOptions !== void 0 && (I = { ...I, ...w.fetchOptions });
    let ae = c;
    !Array.isArray(w) && w?.authToken !== void 0 && (ae = w.authToken);
    let me = pi(e, S ?? {}, Array.isArray(w) || !w ? {} : w), { resolvedConnectionString: R, resolvedURL: $ } = await di(
      r,
      me,
      { application_name: vt }
    ), Ee = typeof k == "function" ? k($.hostname, $.port, { jwtAuth: ae !== void 0 }) : k, ue = {
      "Neon-Connection-String": R,
      "Neon-Raw-Text-Output": "true",
      "Neon-Array-Mode": "true"
    }, Te = await Hu(ae);
    Te && (ue.Authorization = `Bearer ${Te}`), Array.isArray(g) && (ne !== void 0 && (ue["Neon-Batch-Isolation-Level"] = ne), j !== void 0 && (ue["Neon-Batch-Read-Only"] = String(j)), oe !== void 0 && (ue["Neon-Batch-Deferrable"] = String(
      oe
    ))), l || de.disableWarningInBrowsers || gt();
    let ce;
    try {
      ce = await (Q ?? fetch)(Ee, { method: "POST", body: JSON.stringify(he), headers: ue, ...I });
    } catch (G) {
      let q = new N(`Error connecting to database: ${G}`);
      throw q.sourceError = G, q;
    }
    if (ce.ok) {
      let G = await ce.json();
      if (Array.isArray(g)) {
        let q = G.results;
        if (!Array.isArray(q)) throw new N(
          "Neon internal error: unexpected result format"
        );
        return q.map((ge, J) => {
          let ie = w[J] ?? {}, Qt = ie.arrayMode ?? C, Po = ie.fullResults ?? re;
          return hs(ge, { arrayMode: Qt, fullResults: Po, types: ie.types });
        });
      } else {
        let q = w ?? {}, ge = q.arrayMode ?? C, J = q.fullResults ?? re;
        return hs(G, { arrayMode: ge, fullResults: J, types: q.types });
      }
    } else {
      let { status: G } = ce;
      if (G === 400) {
        let q = await ce.json(), ge = new N(q.message);
        for (let J of fi) ge[J] = q[J] ?? void 0;
        throw ge;
      } else {
        let q = await ce.text();
        throw new N(`Server error (HTTP status ${G}): ${q}`);
      }
    }
  }
  __name(m, "m");
  return a(
    m,
    "execute"
  ), f;
}
__name(ys, "ys");
a(ys, "neon");
function hs(r, { arrayMode: e, fullResults: t, types: n }) {
  let i = new ps.default(
    n
  ), s = r.fields.map((c) => c.name), o = r.fields.map((c) => i.getTypeParser(c.dataTypeID)), u = e === true ? r.rows.map((c) => c.map((l, f) => l === null ? null : o[f](l))) : r.rows.map((c) => Object.fromEntries(c.map((l, f) => [s[f], l === null ? null : o[f](l)])));
  return t ? (r.viaNeonFetch = true, r.rowAsArray = e, r.rows = u, r._parsers = o, r._types = i, r) : u;
}
__name(hs, "hs");
a(hs, "processQueryResult");
async function Hu(r) {
  if (typeof r == "string") return r;
  if (typeof r == "function") try {
    return await Promise.resolve(r());
  } catch (e) {
    let t = new N("Error getting auth token.");
    throw e instanceof Error && (t = new N(`Error getting auth token: ${e.message}`)), t;
  }
}
__name(Hu, "Hu");
a(Hu, "getAuthToken");
h();
h();
var _o = we(ot());
h();
var Co = we(ot());
var kn = class kn2 extends Co.Client {
  static {
    __name(this, "kn");
  }
  constructor(t) {
    let n = typeof t == "string" ? { connectionString: t } : {
      ...t,
      ...t && "password" in t ? { password: t.password } : {}
    };
    super({ fallback_application_name: vt, ...n });
    E(this, "config", t);
  }
  get neonConfig() {
    return this.connection.stream;
  }
  connect(t) {
    let { neonConfig: n } = this;
    n.forceDisablePgSSL && (this.ssl = this.connection.ssl = false), this.ssl && n.useSecureWebSocket && console.warn("SSL is enabled for both Postgres (e.g. ?sslmode=require in the connection string + forceDisablePgSSL = false) and the WebSocket tunnel (useSecureWebSocket = true). Double encryption will increase latency and CPU usage. It may be appropriate to disable SSL in the Postgres connection parameters or set forceDisablePgSSL = true.");
    let i = typeof this.config != "string" && this.config?.host !== void 0 || typeof this.config != "string" && this.config?.connectionString !== void 0 || y.env.PGHOST !== void 0, s = y.env.USER ?? y.env.USERNAME;
    if (!i && this.host === "localhost" && this.user === s && this.database === s && this.password === null) throw new Error(`No database host or connection string was set, and key parameters have default values (host: localhost, user: ${s}, db: ${s}, password: null). Is an environment variable missing? Alternatively, if you intended to connect with these parameters, please set the host to 'localhost' explicitly.`);
    let o = super.connect(
      t
    ), u = n.pipelineTLS && this.ssl, c = n.pipelineConnect === "password";
    if (!u && !n.pipelineConnect) return o;
    let l = this.connection;
    if (u && l.on("connect", () => l.stream.emit("data", "S")), c) {
      l.removeAllListeners("authenticationCleartextPassword"), l.removeAllListeners("readyForQuery"), l.once("readyForQuery", () => l.on("readyForQuery", this._handleReadyForQuery.bind(this)));
      let f = this.password, m = Promise.resolve(typeof f == "function" ? f() : f), g = this.ssl ? "sslconnect" : "connect";
      l.on(g, () => {
        this.neonConfig.disableWarningInBrowsers || gt(), m.then((w) => {
          this.password = w, this._handleAuthCleartextPassword(), this._handleReadyForQuery();
        }).catch(
          (w) => l.emit("error", w)
        );
      });
    }
    return o;
  }
  async _handleAuthSASLContinue(t) {
    if (typeof crypto > "u" || crypto.subtle === void 0 || crypto.subtle.importKey === void 0) throw new Error("Cannot use SASL auth when `crypto.subtle` is not defined");
    let n = crypto.subtle, i = this.saslSession, s = this.password, o = t.data;
    if (i.message !== "SASLInitialResponse" || typeof s != "string" || typeof o != "string") throw new Error("SASL: protocol error");
    let u = Object.fromEntries(o.split(",").map((J) => {
      if (!/^.=/.test(J)) throw new Error("SASL: Invalid attribute pair entry");
      let ie = J[0], Qt = J.substring(2);
      return [ie, Qt];
    })), c = u.r, l = u.s, f = u.i;
    if (!c || !/^[!-+--~]+$/.test(c))
      throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce missing/unprintable");
    if (!l || !/^(?:[a-zA-Z0-9+/]{4})*(?:[a-zA-Z0-9+/]{2}==|[a-zA-Z0-9+/]{3}=)?$/.test(l)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt missing/not base64");
    if (!f || !/^[1-9][0-9]*$/.test(f)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: missing/invalid iteration count");
    if (!c.startsWith(
      i.clientNonce
    )) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce does not start with client nonce");
    if (c.length === i.clientNonce.length) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce is too short");
    let m = parseInt(f, 10), g = d.from(l, "base64"), w = new TextEncoder(), S = w.encode(s), k = await n.importKey("raw", S, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), Q = new Uint8Array(await n.sign("HMAC", k, d.concat([g, d.from([0, 0, 0, 1])]))), he = Q;
    for (var I = 0; I < m - 1; I++) Q = new Uint8Array(await n.sign("HMAC", k, Q)), he = d.from(he.map((J, ie) => he[ie] ^ Q[ie]));
    let C = he, re = await n.importKey("raw", C, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), ne = new Uint8Array(await n.sign("HMAC", re, w.encode("Client Key"))), j = await n.digest("SHA-256", ne), oe = "n=*,r=" + i.clientNonce, ae = "r=" + c + ",s=" + l + ",i=" + m, me = "c=biws,r=" + c, R = oe + "," + ae + "," + me, $ = await n.importKey("raw", j, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]);
    var Ee = new Uint8Array(await n.sign("HMAC", $, w.encode(R))), ue = d.from(ne.map((J, ie) => ne[ie] ^ Ee[ie])), Te = ue.toString("base64");
    let ce = await n.importKey("raw", C, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), G = await n.sign("HMAC", ce, w.encode("Server Key")), q = await n.importKey("raw", G, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]);
    var ge = d.from(await n.sign("HMAC", q, w.encode(R)));
    i.message = "SASLResponse", i.serverSignature = ge.toString("base64"), i.response = me + ",p=" + Te, this.connection.sendSCRAMClientFinalMessage(
      this.saslSession.response
    );
  }
};
a(kn, "NeonClient");
var ut = kn;
Ge();
var To = we(Lt());
var Hl = ["options", "application_name", "fallback_application_name", "replication", "statement_timeout", "lock_timeout", "idle_in_transaction_session_timeout", "query_timeout"];
var Un = class Un2 extends _o.Pool {
  static {
    __name(this, "Un");
  }
  constructor() {
    super(...arguments);
    E(this, "Client", ut);
    E(this, "hasFetchUnsupportedListeners", false);
    E(this, "addListener", this.on);
  }
  on(t, n) {
    return t !== "error" && (this.hasFetchUnsupportedListeners = true), super.on(t, n);
  }
  query(t, n, i) {
    if (!de.poolQueryViaFetch || this.hasFetchUnsupportedListeners || typeof t == "function") return super.query(
      t,
      n,
      i
    );
    let s;
    try {
      s = new To.default(this.options);
    } catch {
      return super.query(t, n, i);
    }
    if (Hl.some((c) => s[c]))
      return super.query(t, n, i);
    typeof n == "function" && (i = n, n = void 0);
    let o = a(async () => {
      let c = encodeURIComponent, l = encodeURI, f = `postgresql://${c(s.user)}@${c(s.host)}/${l(s.database)}`;
      return ys(f, { password: s.password ?? void 0, fullResults: true, arrayMode: t.rowMode === "array" }).query(typeof t == "string" ? t : t.text, n ?? t.values ?? [], { types: t.types ?? this.options?.types });
    }, "queryViaFetch"), u = new this.Promise((c) => c(o()));
    if (i) {
      u.then(
        (c) => i(void 0, c),
        (c) => i(c)
      );
      return;
    }
    return u;
  }
};
a(Un, "NeonPool");
Ge();
var ct = we(ot());
h();
var Io = we(Ir());
function jl(r) {
  return Object.entries(r).reduce((t, [n, i]) => (i != null && (t[n] = i), t), /* @__PURE__ */ Object.create(null));
}
__name(jl, "jl");
a(jl, "toConnectionOptions");
function $l(r) {
  return Object.entries(r).reduce((t, [n, i]) => {
    if (n === "ssl") {
      let s = i;
      typeof s == "boolean" && (t[n] = s), typeof s == "object" && (t[n] = jl(s));
    } else if (i != null) if (n === "port") {
      if (i !== "") {
        let s = parseInt(i, 10);
        if (isNaN(s)) throw new Error(`Invalid ${n}: ${i}`);
        t[n] = s;
      }
    } else t[n] = i;
    return t;
  }, /* @__PURE__ */ Object.create(null));
}
__name($l, "$l");
a($l, "toClientConfig");
function Gl(r) {
  return $l((0, Io.parse)(r));
}
__name(Gl, "Gl");
a(
  Gl,
  "parseIntoClientConfig"
);
var export_DatabaseError = ct.DatabaseError;
var export_defaults = ct.defaults;
var export_escapeIdentifier = ct.escapeIdentifier;
var export_escapeLiteral = ct.escapeLiteral;
var export_types = ct.types;

// src/lib/catalog.ts
var DEFAULT_PLATFORM_SETTINGS = {
  maintenanceMode: false,
  maintenanceMessage: "Rudraatma Music Distribution is undergoing scheduled maintenance. Please check back shortly.",
  websiteAnnouncement: "",
  homepageBannerTitle: "Distribution \xB7 Devotion \xB7 Beyond",
  homepageBannerSubtitle: "Global music distribution, 100% artist royalties, YouTube Content ID, and studio-grade catalog control.",
  seoTitle: "RUDRAATMA Music \u2014 Global Music Distribution",
  seoDescription: "Independent Indian and global music distribution platform with 100% royalty transparency.",
  adsEnabled: false,
  analyticsId: "",
  services: {
    distribution: true,
    youtubeContentId: true,
    smartLinks: true,
    googleDrive: true,
    googleSheets: true,
    gmail: true
  },
  paymentSettings: {
    currency: "INR",
    minPayoutThresholdINR: 100,
    razorpayEnabled: true,
    gstPercentage: 18
  },
  platformPolicies: {
    financialRetentionYears: 7,
    kycMandatoryForDistribution: false,
    termsUpdatedAt: "2026-01-01"
  },
  adminTwoFactorEnabled: false,
  newRegistrationsEnabled: true,
  newReleaseSubmissionsEnabled: true,
  announcementBanner: "",
  announcementEnabled: false,
  payoutMinimumINR: 100,
  kycRequiredForDistribution: false,
  first10PromoEnabled: true,
  first10PromoLimit: 10,
  first10PromoDurationDays: 30,
  first10PromoMonthlyReleaseLimit: 5,
  promoBannerText: "Launch Offer: First 10 Verified Artists Receive 1 Month Complimentary Distribution (Up to 5 Releases)"
};
var DEFAULT_AI_SETTINGS = {
  aiAutoReviewEnabled: true,
  autoApproveThreshold: 22,
  autoRejectThreshold: 80,
  acoustIdThreshold: 0.72,
  geminiModel: "gemini-2.5-flash",
  maxRetries: 3
};
var BASE_PLAN_CATALOG = {
  "single-track": {
    id: "single-track",
    name: "Single Track",
    type: "one-time",
    priceINR: 20,
    amountPaise: 2e3,
    billingText: "one-time payment",
    allowance: "1 single track submission",
    description: "1 audio track distribution with free ISRC & UPC barcode generation.",
    isSubscription: false,
    validityDays: 365,
    enabled: true,
    features: [
      "1 audio track distribution (up to 10 min)",
      "Free ISRC & UPC barcode generation",
      "Lossless WAV / FLAC audio ingestion",
      "Cover artwork technical verification",
      "Release scheduling (14+ days in advance)",
      "Standard artist royalty reporting",
      "Centralized artist dashboard access",
      "Email support assistance"
    ]
  },
  "ep-album": {
    id: "ep-album",
    name: "EP / Album",
    type: "one-time",
    priceINR: 50,
    amountPaise: 5e3,
    billingText: "one-time payment",
    allowance: "1 EP or full album submission (up to 15 tracks)",
    description: "Up to 15 tracks per album included with custom ISRCs and album UPC barcode.",
    isSubscription: false,
    validityDays: 365,
    enabled: true,
    features: [
      "Up to 15 tracks per album included",
      "Sequential track ordering & disc numbering",
      "Custom ISRC assigned for every track",
      "Single album-level UPC barcode included",
      "Full metadata management & writer credits",
      "Explicit content declarations per track",
      "Consolidated album reporting breakdown",
      "Priority metadata verification check"
    ]
  },
  "starter-monthly": {
    id: "starter-monthly",
    name: "Starter Monthly",
    type: "monthly",
    priceINR: 149,
    amountPaise: 14900,
    billingText: "/month",
    allowance: "1 release submission per billing month",
    description: "1 release each billing cycle for steady solo creators.",
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    features: [
      "1 release submission each billing cycle",
      "1 primary artist profile management",
      "Free automated ISRC & UPC assignment",
      "Audio & artwork quality validation",
      "Centralized catalog management",
      "Monthly digital royalty statements",
      "Standard support ticketing (24\u201348h response)"
    ]
  },
  "growth-monthly": {
    id: "growth-monthly",
    name: "Growth Monthly",
    type: "monthly",
    priceINR: 200,
    amountPaise: 2e4,
    billingText: "/month",
    allowance: "5 release submissions per billing month",
    description: "5 releases per month, up to 3 artist profiles, and record label creation.",
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    features: [
      "5 release submissions each billing cycle",
      "Up to 3 artist profiles managed",
      "Record label profile creation (My Labels)",
      "Smart Links generator with pre-save landing page",
      "Catalog export & track-level breakdown",
      "Direct payout requests (Bank IMPS / UPI)",
      "Priority ticket queue handling"
    ]
  },
  "unlimited-monthly": {
    id: "unlimited-monthly",
    name: "Unlimited Monthly",
    type: "monthly",
    priceINR: 300,
    amountPaise: 3e4,
    billingText: "/month",
    allowance: "Unlimited releases (fair use)",
    description: "Unlimited releases, unlimited artist profiles, and priority verification queue.",
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    features: [
      "Unlimited release submissions (fair-use policy)",
      "Unlimited managed artist profiles",
      "Multi-label catalog management",
      "Team member workspace invites (Label Manager / Viewer)",
      "Fast-track metadata inspection queue",
      "Automated smart links & custom vanity URLs",
      "Dedicated artist relations desk"
    ]
  },
  "starter-annual": {
    id: "starter-annual",
    name: "Starter Annual",
    type: "annual",
    priceINR: 1688,
    amountPaise: 168800,
    billingText: "/year",
    allowance: "1 release submission per month (12 / year)",
    description: "Save with annual billing. \u20B9149 \xD7 12 \u2212 \u20B9100 discount = \u20B91,688/year.",
    isSubscription: true,
    validityDays: 365,
    enabled: true,
    features: [
      "1 release per month for a full 12 months",
      "Includes \u20B9100 direct annual savings",
      "1 primary artist profile",
      "Uninterrupted catalog preservation",
      "ISRC & UPC barcodes included at no extra fee",
      "Monthly royalty statements & CSV exports",
      "Full year of locked pricing"
    ]
  },
  "growth-annual": {
    id: "growth-annual",
    name: "Growth Annual",
    type: "annual",
    priceINR: 2300,
    amountPaise: 23e4,
    billingText: "/year",
    allowance: "5 release submissions per month (60 / year)",
    description: "Save with annual billing. \u20B9200 \xD7 12 \u2212 \u20B9100 discount = \u20B92,300/year.",
    isSubscription: true,
    validityDays: 365,
    enabled: true,
    features: [
      "Up to 5 releases per month (60 / year)",
      "Includes \u20B9100 direct annual savings",
      "Up to 3 artist profiles and label records",
      "Smart Links & release landing pages included",
      "Catalog batch metadata management",
      "Priority customer assistance",
      "Consolidated annual financial ledger"
    ]
  },
  "unlimited-annual": {
    id: "unlimited-annual",
    name: "Unlimited Annual",
    type: "annual",
    priceINR: 3500,
    amountPaise: 35e4,
    billingText: "/year",
    allowance: "Unlimited releases for 12 months (fair use)",
    description: "Save with annual billing. \u20B9300 \xD7 12 \u2212 \u20B9100 discount = \u20B93,500/year.",
    isSubscription: true,
    validityDays: 365,
    enabled: true,
    features: [
      "Unlimited release submissions all year long",
      "Includes \u20B9100 direct annual savings",
      "Unlimited artist profiles & label entities",
      "Multi-user team management & permissions",
      "Priority technical review queue",
      "Custom pre-save landing pages & tracking links",
      "Dedicated priority artist desk"
    ]
  },
  "promo-first-10-monthly": {
    id: "promo-first-10-monthly",
    name: "First 10 Artists Complimentary Plan",
    type: "monthly",
    priceINR: 0,
    amountPaise: 0,
    billingText: "1-Month Complimentary",
    allowance: "Up to 5 release submissions for 1 month",
    description: "Complimentary 1-month distribution access exclusively for the first 10 Super Admin approved verified artists.",
    isSubscription: true,
    validityDays: 30,
    enabled: false,
    features: [
      "100% complimentary 1-month release access (Zero charges)",
      "Up to 5 release submissions included during promotional month",
      "Free automated ISRC & UPC barcode generation",
      "100% artist royalties retention on cleared DSP statements",
      "No automatic renewal or hidden billing after 1 month"
    ]
  }
};
function buildPlanCatalog(overrides) {
  const catalog = {};
  for (const [id, def] of Object.entries(BASE_PLAN_CATALOG)) {
    const ov = overrides?.[id];
    catalog[id] = {
      ...def,
      ...ov || {},
      enabled: typeof ov?.enabled === "boolean" ? ov.enabled : def.enabled
    };
  }
  return catalog;
}
__name(buildPlanCatalog, "buildPlanCatalog");
function createEmptyDashboard(user) {
  return {
    labels: [],
    releases: [],
    artists: [{ id: "art-1", name: user.fullName, primaryGenre: "Independent", releasesCount: 0 }],
    tickets: [],
    smartLinks: [],
    requests: [],
    transactions: [],
    balance: 0,
    lastPayout: 0,
    planId: user.selectedPlanId || "",
    teamMembers: [{ id: "tm-1", name: user.fullName, email: user.email, role: "Account Owner", status: "Active" }],
    monthlyRoyalties: [],
    dspBreakdown: [],
    topTracks: []
  };
}
__name(createEmptyDashboard, "createEmptyDashboard");
function computeArtistProfileCompletion(profile) {
  const p = profile || {};
  const checks = [
    { key: "stageName", label: "Artist / Stage Name", weight: 18 },
    { key: "legalName", label: "Legal Full Name", weight: 14 },
    { key: "bio", label: "Artist Biography", weight: 14 },
    { key: "primaryGenre", label: "Primary Genre", weight: 12 },
    { key: "country", label: "Country", weight: 10 },
    { key: "city", label: "City", weight: 8 },
    { key: "language", label: "Primary Language", weight: 8 },
    { key: "profileImageUrl", label: "Official Artist Photo", weight: 16 }
  ];
  let score = 0;
  const missingFields = [];
  for (const c of checks) {
    const val = String(p[c.key] || "").trim();
    if (val.length >= (c.key === "bio" ? 20 : 2)) {
      score += c.weight;
    } else {
      missingFields.push(c.label);
    }
  }
  return {
    percent: Math.min(100, Math.round(score)),
    missingFields
  };
}
__name(computeArtistProfileCompletion, "computeArtistProfileCompletion");
function getPlanReleaseLimit(planId) {
  switch (planId) {
    case "single-track":
      return { limit: 1, scope: "one-time" };
    case "ep-album":
      return { limit: 1, scope: "one-time" };
    case "starter-monthly":
      return { limit: 1, scope: "monthly" };
    case "starter-annual":
      return { limit: 12, scope: "annual" };
    case "growth-monthly":
      return { limit: 5, scope: "monthly" };
    case "growth-annual":
      return { limit: 60, scope: "annual" };
    case "promo-first-10-monthly":
      return { limit: 5, scope: "promo" };
    case "unlimited-monthly":
    case "unlimited-annual":
      return { limit: null, scope: "monthly" };
    default:
      return { limit: 0, scope: "one-time" };
  }
}
__name(getPlanReleaseLimit, "getPlanReleaseLimit");
function evaluateReleaseUploadEligibility(user, dashboard, hasPaidOrder = false) {
  if (user.role === "SUPER_ADMIN" || user.role === "admin") {
    return {
      eligible: true,
      planId: "admin-bypass",
      planName: "Administrative Access",
      releasesUsedInCycle: 0,
      releasesLimit: null,
      remainingReleases: null,
      subscriptionStatus: "active"
    };
  }
  if (user.accountStatus === "suspended" || user.accountStatus === "terminated") {
    return {
      eligible: false,
      code: "ACCOUNT_RESTRICTED",
      reason: user.statusReason || `Your account is ${user.accountStatus}.`,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      subscriptionStatus: user.accountStatus
    };
  }
  const sub = dashboard.subscription;
  if (!sub) {
    return {
      eligible: false,
      code: "NO_ACTIVE_PLAN",
      reason: "An active paid plan or Super Admin approved First-10 promotional allocation is required before uploading a release.",
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      subscriptionStatus: "none"
    };
  }
  if (sub.status === "revoked" || sub.status === "cancelled" || sub.status === "expired" || sub.status === "pending") {
    return {
      eligible: false,
      code: "PLAN_INACTIVE",
      reason: `Your distribution plan is ${sub.status}. Activate a valid plan to submit releases.`,
      planId: sub.planId,
      planName: sub.planName,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      expiresAt: sub.expiresAt,
      subscriptionStatus: sub.status
    };
  }
  const nowMs = Date.now();
  const expiresMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
  if (expiresMs && expiresMs <= nowMs) {
    return {
      eligible: false,
      code: "PLAN_EXPIRED",
      reason: "Your active plan or promotional period has expired. Please renew or select a distribution plan.",
      planId: sub.planId,
      planName: sub.planName,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      expiresAt: sub.expiresAt,
      daysRemaining: 0,
      subscriptionStatus: "expired"
    };
  }
  const isPromo = Boolean(sub.isPromotional || sub.planId === "promo-first-10-monthly");
  const isVerifiedGrant = Boolean(
    hasPaidOrder || sub.orderId && (sub.orderId.startsWith("GRANT-") || sub.orderId.startsWith("PROMO-") || sub.orderId.startsWith("order_")) || sub.paymentId && String(sub.paymentId).trim().length > 0
  );
  if (!isPromo && !isVerifiedGrant && sub.amount <= 0) {
    return {
      eligible: false,
      code: "PAYMENT_NOT_VERIFIED",
      reason: "Distribution plan payment has not been verified.",
      planId: sub.planId,
      planName: sub.planName,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      subscriptionStatus: "pending"
    };
  }
  const startedMs = sub.startedAt ? new Date(sub.startedAt).getTime() : 0;
  const activeReleasesInWindow = (dashboard.releases || []).filter((r) => {
    if (r.status === "Draft" || r.status === "Rejected") return false;
    if (!startedMs) return true;
    const t = new Date(r.submittedAt || Date.now()).getTime();
    return t >= startedMs - 6e4;
  });
  const { limit } = getPlanReleaseLimit(sub.planId);
  const used = activeReleasesInWindow.length;
  const daysRemaining = expiresMs ? Math.max(0, Math.ceil((expiresMs - nowMs) / 864e5)) : sub.daysRemaining ?? 30;
  if (limit !== null && used >= limit) {
    return {
      eligible: false,
      code: "RELEASE_LIMIT_REACHED",
      reason: `You have reached the ${limit} release submission limit for ${sub.planName}. Upgrade or renew to upload more releases.`,
      planId: sub.planId,
      planName: sub.planName,
      isPromotional: isPromo,
      promoSlotNumber: sub.promoSlotNumber,
      releasesUsedInCycle: used,
      releasesLimit: limit,
      remainingReleases: 0,
      expiresAt: sub.expiresAt,
      daysRemaining,
      subscriptionStatus: "active"
    };
  }
  return {
    eligible: true,
    planId: sub.planId,
    planName: sub.planName,
    isPromotional: isPromo,
    promoSlotNumber: sub.promoSlotNumber,
    releasesUsedInCycle: used,
    releasesLimit: limit,
    remainingReleases: limit === null ? null : Math.max(0, limit - used),
    expiresAt: sub.expiresAt,
    daysRemaining,
    subscriptionStatus: "active"
  };
}
__name(evaluateReleaseUploadEligibility, "evaluateReleaseUploadEligibility");
function sanitizeUserForClient(user) {
  const { passwordHash: _ignored, ...rest } = user;
  return rest;
}
__name(sanitizeUserForClient, "sanitizeUserForClient");

// node_modules/bcryptjs/index.js
var import_crypto2 = __toESM(require_crypto(), 1);
var randomFallback = null;
function randomBytes(len) {
  try {
    return crypto.getRandomValues(new Uint8Array(len));
  } catch {
  }
  try {
    return import_crypto2.default.randomBytes(len);
  } catch {
  }
  if (!randomFallback) {
    throw Error(
      "Neither WebCryptoAPI nor a crypto module is available. Use bcrypt.setRandomFallback to set an alternative"
    );
  }
  return randomFallback(len);
}
__name(randomBytes, "randomBytes");
function setRandomFallback(random) {
  randomFallback = random;
}
__name(setRandomFallback, "setRandomFallback");
function genSaltSync(rounds, seed_length) {
  rounds = rounds || GENSALT_DEFAULT_LOG2_ROUNDS;
  if (typeof rounds !== "number")
    throw Error(
      "Illegal arguments: " + typeof rounds + ", " + typeof seed_length
    );
  if (rounds < 4) rounds = 4;
  else if (rounds > 31) rounds = 31;
  var salt = [];
  salt.push("$2b$");
  if (rounds < 10) salt.push("0");
  salt.push(rounds.toString());
  salt.push("$");
  salt.push(base64_encode(randomBytes(BCRYPT_SALT_LEN), BCRYPT_SALT_LEN));
  return salt.join("");
}
__name(genSaltSync, "genSaltSync");
function genSalt(rounds, seed_length, callback) {
  if (typeof seed_length === "function")
    callback = seed_length, seed_length = void 0;
  if (typeof rounds === "function") callback = rounds, rounds = void 0;
  if (typeof rounds === "undefined") rounds = GENSALT_DEFAULT_LOG2_ROUNDS;
  else if (typeof rounds !== "number")
    throw Error("illegal arguments: " + typeof rounds);
  function _async(callback2) {
    nextTick(function() {
      try {
        callback2(null, genSaltSync(rounds));
      } catch (err) {
        callback2(err);
      }
    });
  }
  __name(_async, "_async");
  if (callback) {
    if (typeof callback !== "function")
      throw Error("Illegal callback: " + typeof callback);
    _async(callback);
  } else
    return new Promise(function(resolve, reject) {
      _async(function(err, res) {
        if (err) {
          reject(err);
          return;
        }
        resolve(res);
      });
    });
}
__name(genSalt, "genSalt");
function hashSync(password, salt) {
  if (typeof salt === "undefined") salt = GENSALT_DEFAULT_LOG2_ROUNDS;
  if (typeof salt === "number") salt = genSaltSync(salt);
  if (typeof password !== "string" || typeof salt !== "string")
    throw Error("Illegal arguments: " + typeof password + ", " + typeof salt);
  return _hash(password, salt);
}
__name(hashSync, "hashSync");
function hash(password, salt, callback, progressCallback) {
  function _async(callback2) {
    if (typeof password === "string" && typeof salt === "number")
      genSalt(salt, function(err, salt2) {
        _hash(password, salt2, callback2, progressCallback);
      });
    else if (typeof password === "string" && typeof salt === "string")
      _hash(password, salt, callback2, progressCallback);
    else
      nextTick(
        callback2.bind(
          this,
          Error("Illegal arguments: " + typeof password + ", " + typeof salt)
        )
      );
  }
  __name(_async, "_async");
  if (callback) {
    if (typeof callback !== "function")
      throw Error("Illegal callback: " + typeof callback);
    _async(callback);
  } else
    return new Promise(function(resolve, reject) {
      _async(function(err, res) {
        if (err) {
          reject(err);
          return;
        }
        resolve(res);
      });
    });
}
__name(hash, "hash");
function safeStringCompare(known, unknown) {
  var diff = known.length ^ unknown.length;
  for (var i = 0; i < known.length; ++i) {
    diff |= known.charCodeAt(i) ^ unknown.charCodeAt(i);
  }
  return diff === 0;
}
__name(safeStringCompare, "safeStringCompare");
function compareSync(password, hash2) {
  if (typeof password !== "string" || typeof hash2 !== "string")
    throw Error("Illegal arguments: " + typeof password + ", " + typeof hash2);
  if (hash2.length !== 60) return false;
  return safeStringCompare(
    hashSync(password, hash2.substring(0, hash2.length - 31)),
    hash2
  );
}
__name(compareSync, "compareSync");
function compare(password, hashValue, callback, progressCallback) {
  function _async(callback2) {
    if (typeof password !== "string" || typeof hashValue !== "string") {
      nextTick(
        callback2.bind(
          this,
          Error(
            "Illegal arguments: " + typeof password + ", " + typeof hashValue
          )
        )
      );
      return;
    }
    if (hashValue.length !== 60) {
      nextTick(callback2.bind(this, null, false));
      return;
    }
    hash(
      password,
      hashValue.substring(0, 29),
      function(err, comp) {
        if (err) callback2(err);
        else callback2(null, safeStringCompare(comp, hashValue));
      },
      progressCallback
    );
  }
  __name(_async, "_async");
  if (callback) {
    if (typeof callback !== "function")
      throw Error("Illegal callback: " + typeof callback);
    _async(callback);
  } else
    return new Promise(function(resolve, reject) {
      _async(function(err, res) {
        if (err) {
          reject(err);
          return;
        }
        resolve(res);
      });
    });
}
__name(compare, "compare");
function getRounds(hash2) {
  if (typeof hash2 !== "string")
    throw Error("Illegal arguments: " + typeof hash2);
  return parseInt(hash2.split("$")[2], 10);
}
__name(getRounds, "getRounds");
function getSalt(hash2) {
  if (typeof hash2 !== "string")
    throw Error("Illegal arguments: " + typeof hash2);
  if (hash2.length !== 60)
    throw Error("Illegal hash length: " + hash2.length + " != 60");
  return hash2.substring(0, 29);
}
__name(getSalt, "getSalt");
function truncates(password) {
  if (typeof password !== "string")
    throw Error("Illegal arguments: " + typeof password);
  return utf8Length(password) > 72;
}
__name(truncates, "truncates");
var nextTick = typeof setImmediate === "function" ? setImmediate : typeof scheduler === "object" && typeof scheduler.postTask === "function" ? scheduler.postTask.bind(scheduler) : setTimeout;
function utf8Length(string) {
  var len = 0, c = 0;
  for (var i = 0; i < string.length; ++i) {
    c = string.charCodeAt(i);
    if (c < 128) len += 1;
    else if (c < 2048) len += 2;
    else if ((c & 64512) === 55296 && (string.charCodeAt(i + 1) & 64512) === 56320) {
      ++i;
      len += 4;
    } else len += 3;
  }
  return len;
}
__name(utf8Length, "utf8Length");
function utf8Array(string) {
  var offset = 0, c1, c2;
  var buffer = new Array(utf8Length(string));
  for (var i = 0, k = string.length; i < k; ++i) {
    c1 = string.charCodeAt(i);
    if (c1 < 128) {
      buffer[offset++] = c1;
    } else if (c1 < 2048) {
      buffer[offset++] = c1 >> 6 | 192;
      buffer[offset++] = c1 & 63 | 128;
    } else if ((c1 & 64512) === 55296 && ((c2 = string.charCodeAt(i + 1)) & 64512) === 56320) {
      c1 = 65536 + ((c1 & 1023) << 10) + (c2 & 1023);
      ++i;
      buffer[offset++] = c1 >> 18 | 240;
      buffer[offset++] = c1 >> 12 & 63 | 128;
      buffer[offset++] = c1 >> 6 & 63 | 128;
      buffer[offset++] = c1 & 63 | 128;
    } else {
      buffer[offset++] = c1 >> 12 | 224;
      buffer[offset++] = c1 >> 6 & 63 | 128;
      buffer[offset++] = c1 & 63 | 128;
    }
  }
  return buffer;
}
__name(utf8Array, "utf8Array");
var BASE64_CODE = "./ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789".split("");
var BASE64_INDEX = [
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  0,
  1,
  54,
  55,
  56,
  57,
  58,
  59,
  60,
  61,
  62,
  63,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
  9,
  10,
  11,
  12,
  13,
  14,
  15,
  16,
  17,
  18,
  19,
  20,
  21,
  22,
  23,
  24,
  25,
  26,
  27,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  28,
  29,
  30,
  31,
  32,
  33,
  34,
  35,
  36,
  37,
  38,
  39,
  40,
  41,
  42,
  43,
  44,
  45,
  46,
  47,
  48,
  49,
  50,
  51,
  52,
  53,
  -1,
  -1,
  -1,
  -1,
  -1
];
function base64_encode(b2, len) {
  var off = 0, rs2 = [], c1, c2;
  if (len <= 0 || len > b2.length) throw Error("Illegal len: " + len);
  while (off < len) {
    c1 = b2[off++] & 255;
    rs2.push(BASE64_CODE[c1 >> 2 & 63]);
    c1 = (c1 & 3) << 4;
    if (off >= len) {
      rs2.push(BASE64_CODE[c1 & 63]);
      break;
    }
    c2 = b2[off++] & 255;
    c1 |= c2 >> 4 & 15;
    rs2.push(BASE64_CODE[c1 & 63]);
    c1 = (c2 & 15) << 2;
    if (off >= len) {
      rs2.push(BASE64_CODE[c1 & 63]);
      break;
    }
    c2 = b2[off++] & 255;
    c1 |= c2 >> 6 & 3;
    rs2.push(BASE64_CODE[c1 & 63]);
    rs2.push(BASE64_CODE[c2 & 63]);
  }
  return rs2.join("");
}
__name(base64_encode, "base64_encode");
function base64_decode(s, len) {
  var off = 0, slen = s.length, olen = 0, rs2 = [], c1, c2, c3, c4, o, code;
  if (len <= 0) throw Error("Illegal len: " + len);
  while (off < slen - 1 && olen < len) {
    code = s.charCodeAt(off++);
    c1 = code < BASE64_INDEX.length ? BASE64_INDEX[code] : -1;
    code = s.charCodeAt(off++);
    c2 = code < BASE64_INDEX.length ? BASE64_INDEX[code] : -1;
    if (c1 == -1 || c2 == -1) break;
    o = c1 << 2 >>> 0;
    o |= (c2 & 48) >> 4;
    rs2.push(String.fromCharCode(o));
    if (++olen >= len || off >= slen) break;
    code = s.charCodeAt(off++);
    c3 = code < BASE64_INDEX.length ? BASE64_INDEX[code] : -1;
    if (c3 == -1) break;
    o = (c2 & 15) << 4 >>> 0;
    o |= (c3 & 60) >> 2;
    rs2.push(String.fromCharCode(o));
    if (++olen >= len || off >= slen) break;
    code = s.charCodeAt(off++);
    c4 = code < BASE64_INDEX.length ? BASE64_INDEX[code] : -1;
    o = (c3 & 3) << 6 >>> 0;
    o |= c4;
    rs2.push(String.fromCharCode(o));
    ++olen;
  }
  var res = [];
  for (off = 0; off < olen; off++) res.push(rs2[off].charCodeAt(0));
  return res;
}
__name(base64_decode, "base64_decode");
var BCRYPT_SALT_LEN = 16;
var GENSALT_DEFAULT_LOG2_ROUNDS = 10;
var BLOWFISH_NUM_ROUNDS = 16;
var MAX_EXECUTION_TIME = 100;
var P_ORIG = [
  608135816,
  2242054355,
  320440878,
  57701188,
  2752067618,
  698298832,
  137296536,
  3964562569,
  1160258022,
  953160567,
  3193202383,
  887688300,
  3232508343,
  3380367581,
  1065670069,
  3041331479,
  2450970073,
  2306472731
];
var S_ORIG = [
  3509652390,
  2564797868,
  805139163,
  3491422135,
  3101798381,
  1780907670,
  3128725573,
  4046225305,
  614570311,
  3012652279,
  134345442,
  2240740374,
  1667834072,
  1901547113,
  2757295779,
  4103290238,
  227898511,
  1921955416,
  1904987480,
  2182433518,
  2069144605,
  3260701109,
  2620446009,
  720527379,
  3318853667,
  677414384,
  3393288472,
  3101374703,
  2390351024,
  1614419982,
  1822297739,
  2954791486,
  3608508353,
  3174124327,
  2024746970,
  1432378464,
  3864339955,
  2857741204,
  1464375394,
  1676153920,
  1439316330,
  715854006,
  3033291828,
  289532110,
  2706671279,
  2087905683,
  3018724369,
  1668267050,
  732546397,
  1947742710,
  3462151702,
  2609353502,
  2950085171,
  1814351708,
  2050118529,
  680887927,
  999245976,
  1800124847,
  3300911131,
  1713906067,
  1641548236,
  4213287313,
  1216130144,
  1575780402,
  4018429277,
  3917837745,
  3693486850,
  3949271944,
  596196993,
  3549867205,
  258830323,
  2213823033,
  772490370,
  2760122372,
  1774776394,
  2652871518,
  566650946,
  4142492826,
  1728879713,
  2882767088,
  1783734482,
  3629395816,
  2517608232,
  2874225571,
  1861159788,
  326777828,
  3124490320,
  2130389656,
  2716951837,
  967770486,
  1724537150,
  2185432712,
  2364442137,
  1164943284,
  2105845187,
  998989502,
  3765401048,
  2244026483,
  1075463327,
  1455516326,
  1322494562,
  910128902,
  469688178,
  1117454909,
  936433444,
  3490320968,
  3675253459,
  1240580251,
  122909385,
  2157517691,
  634681816,
  4142456567,
  3825094682,
  3061402683,
  2540495037,
  79693498,
  3249098678,
  1084186820,
  1583128258,
  426386531,
  1761308591,
  1047286709,
  322548459,
  995290223,
  1845252383,
  2603652396,
  3431023940,
  2942221577,
  3202600964,
  3727903485,
  1712269319,
  422464435,
  3234572375,
  1170764815,
  3523960633,
  3117677531,
  1434042557,
  442511882,
  3600875718,
  1076654713,
  1738483198,
  4213154764,
  2393238008,
  3677496056,
  1014306527,
  4251020053,
  793779912,
  2902807211,
  842905082,
  4246964064,
  1395751752,
  1040244610,
  2656851899,
  3396308128,
  445077038,
  3742853595,
  3577915638,
  679411651,
  2892444358,
  2354009459,
  1767581616,
  3150600392,
  3791627101,
  3102740896,
  284835224,
  4246832056,
  1258075500,
  768725851,
  2589189241,
  3069724005,
  3532540348,
  1274779536,
  3789419226,
  2764799539,
  1660621633,
  3471099624,
  4011903706,
  913787905,
  3497959166,
  737222580,
  2514213453,
  2928710040,
  3937242737,
  1804850592,
  3499020752,
  2949064160,
  2386320175,
  2390070455,
  2415321851,
  4061277028,
  2290661394,
  2416832540,
  1336762016,
  1754252060,
  3520065937,
  3014181293,
  791618072,
  3188594551,
  3933548030,
  2332172193,
  3852520463,
  3043980520,
  413987798,
  3465142937,
  3030929376,
  4245938359,
  2093235073,
  3534596313,
  375366246,
  2157278981,
  2479649556,
  555357303,
  3870105701,
  2008414854,
  3344188149,
  4221384143,
  3956125452,
  2067696032,
  3594591187,
  2921233993,
  2428461,
  544322398,
  577241275,
  1471733935,
  610547355,
  4027169054,
  1432588573,
  1507829418,
  2025931657,
  3646575487,
  545086370,
  48609733,
  2200306550,
  1653985193,
  298326376,
  1316178497,
  3007786442,
  2064951626,
  458293330,
  2589141269,
  3591329599,
  3164325604,
  727753846,
  2179363840,
  146436021,
  1461446943,
  4069977195,
  705550613,
  3059967265,
  3887724982,
  4281599278,
  3313849956,
  1404054877,
  2845806497,
  146425753,
  1854211946,
  1266315497,
  3048417604,
  3681880366,
  3289982499,
  290971e4,
  1235738493,
  2632868024,
  2414719590,
  3970600049,
  1771706367,
  1449415276,
  3266420449,
  422970021,
  1963543593,
  2690192192,
  3826793022,
  1062508698,
  1531092325,
  1804592342,
  2583117782,
  2714934279,
  4024971509,
  1294809318,
  4028980673,
  1289560198,
  2221992742,
  1669523910,
  35572830,
  157838143,
  1052438473,
  1016535060,
  1802137761,
  1753167236,
  1386275462,
  3080475397,
  2857371447,
  1040679964,
  2145300060,
  2390574316,
  1461121720,
  2956646967,
  4031777805,
  4028374788,
  33600511,
  2920084762,
  1018524850,
  629373528,
  3691585981,
  3515945977,
  2091462646,
  2486323059,
  586499841,
  988145025,
  935516892,
  3367335476,
  2599673255,
  2839830854,
  265290510,
  3972581182,
  2759138881,
  3795373465,
  1005194799,
  847297441,
  406762289,
  1314163512,
  1332590856,
  1866599683,
  4127851711,
  750260880,
  613907577,
  1450815602,
  3165620655,
  3734664991,
  3650291728,
  3012275730,
  3704569646,
  1427272223,
  778793252,
  1343938022,
  2676280711,
  2052605720,
  1946737175,
  3164576444,
  3914038668,
  3967478842,
  3682934266,
  1661551462,
  3294938066,
  4011595847,
  840292616,
  3712170807,
  616741398,
  312560963,
  711312465,
  1351876610,
  322626781,
  1910503582,
  271666773,
  2175563734,
  1594956187,
  70604529,
  3617834859,
  1007753275,
  1495573769,
  4069517037,
  2549218298,
  2663038764,
  504708206,
  2263041392,
  3941167025,
  2249088522,
  1514023603,
  1998579484,
  1312622330,
  694541497,
  2582060303,
  2151582166,
  1382467621,
  776784248,
  2618340202,
  3323268794,
  2497899128,
  2784771155,
  503983604,
  4076293799,
  907881277,
  423175695,
  432175456,
  1378068232,
  4145222326,
  3954048622,
  3938656102,
  3820766613,
  2793130115,
  2977904593,
  26017576,
  3274890735,
  3194772133,
  1700274565,
  1756076034,
  4006520079,
  3677328699,
  720338349,
  1533947780,
  354530856,
  688349552,
  3973924725,
  1637815568,
  332179504,
  3949051286,
  53804574,
  2852348879,
  3044236432,
  1282449977,
  3583942155,
  3416972820,
  4006381244,
  1617046695,
  2628476075,
  3002303598,
  1686838959,
  431878346,
  2686675385,
  1700445008,
  1080580658,
  1009431731,
  832498133,
  3223435511,
  2605976345,
  2271191193,
  2516031870,
  1648197032,
  4164389018,
  2548247927,
  300782431,
  375919233,
  238389289,
  3353747414,
  2531188641,
  2019080857,
  1475708069,
  455242339,
  2609103871,
  448939670,
  3451063019,
  1395535956,
  2413381860,
  1841049896,
  1491858159,
  885456874,
  4264095073,
  4001119347,
  1565136089,
  3898914787,
  1108368660,
  540939232,
  1173283510,
  2745871338,
  3681308437,
  4207628240,
  3343053890,
  4016749493,
  1699691293,
  1103962373,
  3625875870,
  2256883143,
  3830138730,
  1031889488,
  3479347698,
  1535977030,
  4236805024,
  3251091107,
  2132092099,
  1774941330,
  1199868427,
  1452454533,
  157007616,
  2904115357,
  342012276,
  595725824,
  1480756522,
  206960106,
  497939518,
  591360097,
  863170706,
  2375253569,
  3596610801,
  1814182875,
  2094937945,
  3421402208,
  1082520231,
  3463918190,
  2785509508,
  435703966,
  3908032597,
  1641649973,
  2842273706,
  3305899714,
  1510255612,
  2148256476,
  2655287854,
  3276092548,
  4258621189,
  236887753,
  3681803219,
  274041037,
  1734335097,
  3815195456,
  3317970021,
  1899903192,
  1026095262,
  4050517792,
  356393447,
  2410691914,
  3873677099,
  3682840055,
  3913112168,
  2491498743,
  4132185628,
  2489919796,
  1091903735,
  1979897079,
  3170134830,
  3567386728,
  3557303409,
  857797738,
  1136121015,
  1342202287,
  507115054,
  2535736646,
  337727348,
  3213592640,
  1301675037,
  2528481711,
  1895095763,
  1721773893,
  3216771564,
  62756741,
  2142006736,
  835421444,
  2531993523,
  1442658625,
  3659876326,
  2882144922,
  676362277,
  1392781812,
  170690266,
  3921047035,
  1759253602,
  3611846912,
  1745797284,
  664899054,
  1329594018,
  3901205900,
  3045908486,
  2062866102,
  2865634940,
  3543621612,
  3464012697,
  1080764994,
  553557557,
  3656615353,
  3996768171,
  991055499,
  499776247,
  1265440854,
  648242737,
  3940784050,
  980351604,
  3713745714,
  1749149687,
  3396870395,
  4211799374,
  3640570775,
  1161844396,
  3125318951,
  1431517754,
  545492359,
  4268468663,
  3499529547,
  1437099964,
  2702547544,
  3433638243,
  2581715763,
  2787789398,
  1060185593,
  1593081372,
  2418618748,
  4260947970,
  69676912,
  2159744348,
  86519011,
  2512459080,
  3838209314,
  1220612927,
  3339683548,
  133810670,
  1090789135,
  1078426020,
  1569222167,
  845107691,
  3583754449,
  4072456591,
  1091646820,
  628848692,
  1613405280,
  3757631651,
  526609435,
  236106946,
  48312990,
  2942717905,
  3402727701,
  1797494240,
  859738849,
  992217954,
  4005476642,
  2243076622,
  3870952857,
  3732016268,
  765654824,
  3490871365,
  2511836413,
  1685915746,
  3888969200,
  1414112111,
  2273134842,
  3281911079,
  4080962846,
  172450625,
  2569994100,
  980381355,
  4109958455,
  2819808352,
  2716589560,
  2568741196,
  3681446669,
  3329971472,
  1835478071,
  660984891,
  3704678404,
  4045999559,
  3422617507,
  3040415634,
  1762651403,
  1719377915,
  3470491036,
  2693910283,
  3642056355,
  3138596744,
  1364962596,
  2073328063,
  1983633131,
  926494387,
  3423689081,
  2150032023,
  4096667949,
  1749200295,
  3328846651,
  309677260,
  2016342300,
  1779581495,
  3079819751,
  111262694,
  1274766160,
  443224088,
  298511866,
  1025883608,
  3806446537,
  1145181785,
  168956806,
  3641502830,
  3584813610,
  1689216846,
  3666258015,
  3200248200,
  1692713982,
  2646376535,
  4042768518,
  1618508792,
  1610833997,
  3523052358,
  4130873264,
  2001055236,
  3610705100,
  2202168115,
  4028541809,
  2961195399,
  1006657119,
  2006996926,
  3186142756,
  1430667929,
  3210227297,
  1314452623,
  4074634658,
  4101304120,
  2273951170,
  1399257539,
  3367210612,
  3027628629,
  1190975929,
  2062231137,
  2333990788,
  2221543033,
  2438960610,
  1181637006,
  548689776,
  2362791313,
  3372408396,
  3104550113,
  3145860560,
  296247880,
  1970579870,
  3078560182,
  3769228297,
  1714227617,
  3291629107,
  3898220290,
  166772364,
  1251581989,
  493813264,
  448347421,
  195405023,
  2709975567,
  677966185,
  3703036547,
  1463355134,
  2715995803,
  1338867538,
  1343315457,
  2802222074,
  2684532164,
  233230375,
  2599980071,
  2000651841,
  3277868038,
  1638401717,
  4028070440,
  3237316320,
  6314154,
  819756386,
  300326615,
  590932579,
  1405279636,
  3267499572,
  3150704214,
  2428286686,
  3959192993,
  3461946742,
  1862657033,
  1266418056,
  963775037,
  2089974820,
  2263052895,
  1917689273,
  448879540,
  3550394620,
  3981727096,
  150775221,
  3627908307,
  1303187396,
  508620638,
  2975983352,
  2726630617,
  1817252668,
  1876281319,
  1457606340,
  908771278,
  3720792119,
  3617206836,
  2455994898,
  1729034894,
  1080033504,
  976866871,
  3556439503,
  2881648439,
  1522871579,
  1555064734,
  1336096578,
  3548522304,
  2579274686,
  3574697629,
  3205460757,
  3593280638,
  3338716283,
  3079412587,
  564236357,
  2993598910,
  1781952180,
  1464380207,
  3163844217,
  3332601554,
  1699332808,
  1393555694,
  1183702653,
  3581086237,
  1288719814,
  691649499,
  2847557200,
  2895455976,
  3193889540,
  2717570544,
  1781354906,
  1676643554,
  2592534050,
  3230253752,
  1126444790,
  2770207658,
  2633158820,
  2210423226,
  2615765581,
  2414155088,
  3127139286,
  673620729,
  2805611233,
  1269405062,
  4015350505,
  3341807571,
  4149409754,
  1057255273,
  2012875353,
  2162469141,
  2276492801,
  2601117357,
  993977747,
  3918593370,
  2654263191,
  753973209,
  36408145,
  2530585658,
  25011837,
  3520020182,
  2088578344,
  530523599,
  2918365339,
  1524020338,
  1518925132,
  3760827505,
  3759777254,
  1202760957,
  3985898139,
  3906192525,
  674977740,
  4174734889,
  2031300136,
  2019492241,
  3983892565,
  4153806404,
  3822280332,
  352677332,
  2297720250,
  60907813,
  90501309,
  3286998549,
  1016092578,
  2535922412,
  2839152426,
  457141659,
  509813237,
  4120667899,
  652014361,
  1966332200,
  2975202805,
  55981186,
  2327461051,
  676427537,
  3255491064,
  2882294119,
  3433927263,
  1307055953,
  942726286,
  933058658,
  2468411793,
  3933900994,
  4215176142,
  1361170020,
  2001714738,
  2830558078,
  3274259782,
  1222529897,
  1679025792,
  2729314320,
  3714953764,
  1770335741,
  151462246,
  3013232138,
  1682292957,
  1483529935,
  471910574,
  1539241949,
  458788160,
  3436315007,
  1807016891,
  3718408830,
  978976581,
  1043663428,
  3165965781,
  1927990952,
  4200891579,
  2372276910,
  3208408903,
  3533431907,
  1412390302,
  2931980059,
  4132332400,
  1947078029,
  3881505623,
  4168226417,
  2941484381,
  1077988104,
  1320477388,
  886195818,
  18198404,
  3786409e3,
  2509781533,
  112762804,
  3463356488,
  1866414978,
  891333506,
  18488651,
  661792760,
  1628790961,
  3885187036,
  3141171499,
  876946877,
  2693282273,
  1372485963,
  791857591,
  2686433993,
  3759982718,
  3167212022,
  3472953795,
  2716379847,
  445679433,
  3561995674,
  3504004811,
  3574258232,
  54117162,
  3331405415,
  2381918588,
  3769707343,
  4154350007,
  1140177722,
  4074052095,
  668550556,
  3214352940,
  367459370,
  261225585,
  2610173221,
  4209349473,
  3468074219,
  3265815641,
  314222801,
  3066103646,
  3808782860,
  282218597,
  3406013506,
  3773591054,
  379116347,
  1285071038,
  846784868,
  2669647154,
  3771962079,
  3550491691,
  2305946142,
  453669953,
  1268987020,
  3317592352,
  3279303384,
  3744833421,
  2610507566,
  3859509063,
  266596637,
  3847019092,
  517658769,
  3462560207,
  3443424879,
  370717030,
  4247526661,
  2224018117,
  4143653529,
  4112773975,
  2788324899,
  2477274417,
  1456262402,
  2901442914,
  1517677493,
  1846949527,
  2295493580,
  3734397586,
  2176403920,
  1280348187,
  1908823572,
  3871786941,
  846861322,
  1172426758,
  3287448474,
  3383383037,
  1655181056,
  3139813346,
  901632758,
  1897031941,
  2986607138,
  3066810236,
  3447102507,
  1393639104,
  373351379,
  950779232,
  625454576,
  3124240540,
  4148612726,
  2007998917,
  544563296,
  2244738638,
  2330496472,
  2058025392,
  1291430526,
  424198748,
  50039436,
  29584100,
  3605783033,
  2429876329,
  2791104160,
  1057563949,
  3255363231,
  3075367218,
  3463963227,
  1469046755,
  985887462
];
var C_ORIG = [
  1332899944,
  1700884034,
  1701343084,
  1684370003,
  1668446532,
  1869963892
];
function _encipher(lr2, off, P, S) {
  var n, l = lr2[off], r = lr2[off + 1];
  l ^= P[0];
  n = S[l >>> 24];
  n += S[256 | l >> 16 & 255];
  n ^= S[512 | l >> 8 & 255];
  n += S[768 | l & 255];
  r ^= n ^ P[1];
  n = S[r >>> 24];
  n += S[256 | r >> 16 & 255];
  n ^= S[512 | r >> 8 & 255];
  n += S[768 | r & 255];
  l ^= n ^ P[2];
  n = S[l >>> 24];
  n += S[256 | l >> 16 & 255];
  n ^= S[512 | l >> 8 & 255];
  n += S[768 | l & 255];
  r ^= n ^ P[3];
  n = S[r >>> 24];
  n += S[256 | r >> 16 & 255];
  n ^= S[512 | r >> 8 & 255];
  n += S[768 | r & 255];
  l ^= n ^ P[4];
  n = S[l >>> 24];
  n += S[256 | l >> 16 & 255];
  n ^= S[512 | l >> 8 & 255];
  n += S[768 | l & 255];
  r ^= n ^ P[5];
  n = S[r >>> 24];
  n += S[256 | r >> 16 & 255];
  n ^= S[512 | r >> 8 & 255];
  n += S[768 | r & 255];
  l ^= n ^ P[6];
  n = S[l >>> 24];
  n += S[256 | l >> 16 & 255];
  n ^= S[512 | l >> 8 & 255];
  n += S[768 | l & 255];
  r ^= n ^ P[7];
  n = S[r >>> 24];
  n += S[256 | r >> 16 & 255];
  n ^= S[512 | r >> 8 & 255];
  n += S[768 | r & 255];
  l ^= n ^ P[8];
  n = S[l >>> 24];
  n += S[256 | l >> 16 & 255];
  n ^= S[512 | l >> 8 & 255];
  n += S[768 | l & 255];
  r ^= n ^ P[9];
  n = S[r >>> 24];
  n += S[256 | r >> 16 & 255];
  n ^= S[512 | r >> 8 & 255];
  n += S[768 | r & 255];
  l ^= n ^ P[10];
  n = S[l >>> 24];
  n += S[256 | l >> 16 & 255];
  n ^= S[512 | l >> 8 & 255];
  n += S[768 | l & 255];
  r ^= n ^ P[11];
  n = S[r >>> 24];
  n += S[256 | r >> 16 & 255];
  n ^= S[512 | r >> 8 & 255];
  n += S[768 | r & 255];
  l ^= n ^ P[12];
  n = S[l >>> 24];
  n += S[256 | l >> 16 & 255];
  n ^= S[512 | l >> 8 & 255];
  n += S[768 | l & 255];
  r ^= n ^ P[13];
  n = S[r >>> 24];
  n += S[256 | r >> 16 & 255];
  n ^= S[512 | r >> 8 & 255];
  n += S[768 | r & 255];
  l ^= n ^ P[14];
  n = S[l >>> 24];
  n += S[256 | l >> 16 & 255];
  n ^= S[512 | l >> 8 & 255];
  n += S[768 | l & 255];
  r ^= n ^ P[15];
  n = S[r >>> 24];
  n += S[256 | r >> 16 & 255];
  n ^= S[512 | r >> 8 & 255];
  n += S[768 | r & 255];
  l ^= n ^ P[16];
  lr2[off] = r ^ P[BLOWFISH_NUM_ROUNDS + 1];
  lr2[off + 1] = l;
  return lr2;
}
__name(_encipher, "_encipher");
function _streamtoword(data, offp) {
  for (var i = 0, word = 0; i < 4; ++i)
    word = word << 8 | data[offp] & 255, offp = (offp + 1) % data.length;
  return { key: word, offp };
}
__name(_streamtoword, "_streamtoword");
function _key(key, P, S) {
  var offset = 0, lr2 = [0, 0], plen = P.length, slen = S.length, sw;
  for (var i = 0; i < plen; i++)
    sw = _streamtoword(key, offset), offset = sw.offp, P[i] = P[i] ^ sw.key;
  for (i = 0; i < plen; i += 2)
    lr2 = _encipher(lr2, 0, P, S), P[i] = lr2[0], P[i + 1] = lr2[1];
  for (i = 0; i < slen; i += 2)
    lr2 = _encipher(lr2, 0, P, S), S[i] = lr2[0], S[i + 1] = lr2[1];
}
__name(_key, "_key");
function _ekskey(data, key, P, S) {
  var offp = 0, lr2 = [0, 0], plen = P.length, slen = S.length, sw;
  for (var i = 0; i < plen; i++)
    sw = _streamtoword(key, offp), offp = sw.offp, P[i] = P[i] ^ sw.key;
  offp = 0;
  for (i = 0; i < plen; i += 2)
    sw = _streamtoword(data, offp), offp = sw.offp, lr2[0] ^= sw.key, sw = _streamtoword(data, offp), offp = sw.offp, lr2[1] ^= sw.key, lr2 = _encipher(lr2, 0, P, S), P[i] = lr2[0], P[i + 1] = lr2[1];
  for (i = 0; i < slen; i += 2)
    sw = _streamtoword(data, offp), offp = sw.offp, lr2[0] ^= sw.key, sw = _streamtoword(data, offp), offp = sw.offp, lr2[1] ^= sw.key, lr2 = _encipher(lr2, 0, P, S), S[i] = lr2[0], S[i + 1] = lr2[1];
}
__name(_ekskey, "_ekskey");
function _crypt(b2, salt, rounds, callback, progressCallback) {
  var cdata = C_ORIG.slice(), clen = cdata.length, err;
  if (rounds < 4 || rounds > 31) {
    err = Error("Illegal number of rounds (4-31): " + rounds);
    if (callback) {
      nextTick(callback.bind(this, err));
      return;
    } else throw err;
  }
  if (salt.length !== BCRYPT_SALT_LEN) {
    err = Error(
      "Illegal salt length: " + salt.length + " != " + BCRYPT_SALT_LEN
    );
    if (callback) {
      nextTick(callback.bind(this, err));
      return;
    } else throw err;
  }
  rounds = 1 << rounds >>> 0;
  var P, S, i = 0, j;
  if (typeof Int32Array === "function") {
    P = new Int32Array(P_ORIG);
    S = new Int32Array(S_ORIG);
  } else {
    P = P_ORIG.slice();
    S = S_ORIG.slice();
  }
  _ekskey(salt, b2, P, S);
  function next() {
    if (progressCallback) progressCallback(i / rounds);
    if (i < rounds) {
      var start = Date.now();
      for (; i < rounds; ) {
        i = i + 1;
        _key(b2, P, S);
        _key(salt, P, S);
        if (Date.now() - start > MAX_EXECUTION_TIME) break;
      }
    } else {
      for (i = 0; i < 64; i++)
        for (j = 0; j < clen >> 1; j++) _encipher(cdata, j << 1, P, S);
      var ret = [];
      for (i = 0; i < clen; i++)
        ret.push((cdata[i] >> 24 & 255) >>> 0), ret.push((cdata[i] >> 16 & 255) >>> 0), ret.push((cdata[i] >> 8 & 255) >>> 0), ret.push((cdata[i] & 255) >>> 0);
      if (callback) {
        callback(null, ret);
        return;
      } else return ret;
    }
    if (callback) nextTick(next);
  }
  __name(next, "next");
  if (typeof callback !== "undefined") {
    next();
  } else {
    var res;
    while (true) if (typeof (res = next()) !== "undefined") return res || [];
  }
}
__name(_crypt, "_crypt");
function _hash(password, salt, callback, progressCallback) {
  var err;
  if (typeof password !== "string" || typeof salt !== "string") {
    err = Error("Invalid string / salt: Not a string");
    if (callback) {
      nextTick(callback.bind(this, err));
      return;
    } else throw err;
  }
  var minor, offset;
  if (salt.charAt(0) !== "$" || salt.charAt(1) !== "2") {
    err = Error("Invalid salt version: " + salt.substring(0, 2));
    if (callback) {
      nextTick(callback.bind(this, err));
      return;
    } else throw err;
  }
  if (salt.charAt(2) === "$") minor = String.fromCharCode(0), offset = 3;
  else {
    minor = salt.charAt(2);
    if (minor !== "a" && minor !== "b" && minor !== "y" || salt.charAt(3) !== "$") {
      err = Error("Invalid salt revision: " + salt.substring(2, 4));
      if (callback) {
        nextTick(callback.bind(this, err));
        return;
      } else throw err;
    }
    offset = 4;
  }
  if (salt.charAt(offset + 2) > "$") {
    err = Error("Missing salt rounds");
    if (callback) {
      nextTick(callback.bind(this, err));
      return;
    } else throw err;
  }
  var r1 = parseInt(salt.substring(offset, offset + 1), 10) * 10, r2 = parseInt(salt.substring(offset + 1, offset + 2), 10), rounds = r1 + r2, real_salt = salt.substring(offset + 3, offset + 25);
  password += minor >= "a" ? "\0" : "";
  var passwordb = utf8Array(password), saltb = base64_decode(real_salt, BCRYPT_SALT_LEN);
  function finish(bytes) {
    var res = [];
    res.push("$2");
    if (minor >= "a") res.push(minor);
    res.push("$");
    if (rounds < 10) res.push("0");
    res.push(rounds.toString());
    res.push("$");
    res.push(base64_encode(saltb, saltb.length));
    res.push(base64_encode(bytes, C_ORIG.length * 4 - 1));
    return res.join("");
  }
  __name(finish, "finish");
  if (typeof callback == "undefined")
    return finish(_crypt(passwordb, saltb, rounds));
  else {
    _crypt(
      passwordb,
      saltb,
      rounds,
      function(err2, bytes) {
        if (err2) callback(err2, null);
        else callback(null, finish(bytes));
      },
      progressCallback
    );
  }
}
__name(_hash, "_hash");
function encodeBase64(bytes, length) {
  return base64_encode(bytes, length);
}
__name(encodeBase64, "encodeBase64");
function decodeBase64(string, length) {
  return base64_decode(string, length);
}
__name(decodeBase64, "decodeBase64");
var bcryptjs_default = {
  setRandomFallback,
  genSaltSync,
  genSalt,
  hashSync,
  hash,
  compareSync,
  compare,
  getRounds,
  getSalt,
  truncates,
  encodeBase64,
  decodeBase64
};

// src/lib/crypto.ts
var encoder = new TextEncoder();
function toHex(bytes) {
  return Array.from(bytes).map((b2) => b2.toString(16).padStart(2, "0")).join("");
}
__name(toHex, "toHex");
function fromHex(hex) {
  const clean = hex.trim();
  if (clean.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    out[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return out;
}
__name(fromHex, "fromHex");
function randomBytes2(length) {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return arr;
}
__name(randomBytes2, "randomBytes");
function randomHex(byteLength) {
  return toHex(randomBytes2(byteLength));
}
__name(randomHex, "randomHex");
function randomOtpCode() {
  const limit = 4294e6;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return String(1e5 + buf[0] % 9e5);
    }
  }
}
__name(randomOtpCode, "randomOtpCode");
function timingSafeEqualStr(a2, b2) {
  const bytesA = encoder.encode(a2);
  const bytesB = encoder.encode(b2);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}
__name(timingSafeEqualStr, "timingSafeEqualStr");
function timingSafeEqualHex(hexA, hexB) {
  if (!/^[a-f0-9]+$/i.test(hexA) || !/^[a-f0-9]+$/i.test(hexB) || hexA.length !== hexB.length) {
    return false;
  }
  const a2 = fromHex(hexA);
  const b2 = fromHex(hexB);
  if (a2.length !== b2.length) return false;
  let diff = 0;
  for (let i = 0; i < a2.length; i++) {
    diff |= a2[i] ^ b2[i];
  }
  return diff === 0;
}
__name(timingSafeEqualHex, "timingSafeEqualHex");
async function sha256Hex(input) {
  const data = typeof input === "string" ? encoder.encode(input) : new Uint8Array(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(digest));
}
__name(sha256Hex, "sha256Hex");
async function hmacSha256Hex(secret, payload) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const data = typeof payload === "string" ? encoder.encode(payload) : new Uint8Array(payload);
  const sig = await crypto.subtle.sign("HMAC", key, data);
  return toHex(new Uint8Array(sig));
}
__name(hmacSha256Hex, "hmacSha256Hex");
async function hmacSha256Raw(keyBytes, data) {
  const rawKey = typeof keyBytes === "string" ? encoder.encode(keyBytes) : new Uint8Array(keyBytes);
  const key = await crypto.subtle.importKey("raw", rawKey, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return new Uint8Array(sig);
}
__name(hmacSha256Raw, "hmacSha256Raw");
var PBKDF2_ITERATIONS = 1e5;
async function hashPassword(password) {
  const salt = randomBytes2(16);
  const baseKey = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new Uint8Array(salt), iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    baseKey,
    256
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(new Uint8Array(derived))}`;
}
__name(hashPassword, "hashPassword");
async function verifyPbkdf2Password(password, storedHash) {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 1e4 || !saltHex || !expectedHex) return false;
  const salt = fromHex(saltHex);
  const baseKey = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new Uint8Array(salt), iterations, hash: "SHA-256" },
    baseKey,
    256
  );
  return timingSafeEqualHex(toHex(new Uint8Array(derived)), expectedHex);
}
__name(verifyPbkdf2Password, "verifyPbkdf2Password");
async function verifyAndUpgradePassword(user, plainPassword, env, persistUser, fetcher = fetch) {
  if (!user.passwordHash) return { valid: false };
  if (user.passwordHash.startsWith("pbkdf2_sha256$")) {
    const valid = await verifyPbkdf2Password(plainPassword, user.passwordHash);
    return { valid };
  }
  if (/^[a-f0-9]{64}$/i.test(user.passwordHash)) {
    const computed = await sha256Hex(plainPassword);
    if (timingSafeEqualHex(computed, user.passwordHash)) {
      user.passwordHash = await hashPassword(plainPassword);
      await persistUser(user);
      return { valid: true };
    }
    return { valid: false };
  }
  if (user.passwordHash.startsWith("$2a$") || user.passwordHash.startsWith("$2b$") || user.passwordHash.startsWith("$2y$")) {
    const verifierUrl = (env.PASSWORD_VERIFIER_URL || "").trim();
    if (verifierUrl) {
      try {
        const res = await fetcher(verifierUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...env.PASSWORD_VERIFIER_TOKEN ? { Authorization: `Bearer ${env.PASSWORD_VERIFIER_TOKEN.trim()}` } : {}
          },
          body: JSON.stringify({ password: plainPassword, hash: user.passwordHash })
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.valid) {
            user.passwordHash = await hashPassword(plainPassword);
            await persistUser(user);
            return { valid: true };
          }
          return { valid: false };
        }
      } catch {
      }
    }
    try {
      const matched = await bcryptjs_default.compare(plainPassword, user.passwordHash);
      if (matched) {
        user.passwordHash = await hashPassword(plainPassword);
        await persistUser(user);
        return { valid: true };
      }
      return { valid: false };
    } catch {
      return {
        valid: false,
        cpuLimitNote: "Legacy bcrypt password verification could not complete within Worker CPU budget. Use Forgot Password to upgrade your account hash."
      };
    }
  }
  return { valid: false };
}
__name(verifyAndUpgradePassword, "verifyAndUpgradePassword");
function base64EncodeBytes(bytes) {
  let binary = "";
  const chunkSize = 32768;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
__name(base64EncodeBytes, "base64EncodeBytes");
function base64EncodeText(text) {
  return base64EncodeBytes(encoder.encode(text));
}
__name(base64EncodeText, "base64EncodeText");

// src/db/neon.ts
function resolveDatabaseUrl(env) {
  return (env.DATABASE_URL || env.EXTERNAL_DATABASE_URL || "").trim();
}
__name(resolveDatabaseUrl, "resolveDatabaseUrl");
function createNeonSqlDriver(env) {
  const dbUrl = resolveDatabaseUrl(env);
  if (!dbUrl) {
    throw new Error("DATABASE_URL is not configured.");
  }
  const client = ys(dbUrl, { fullResults: true });
  return {
    async query(sql, params = []) {
      const res = await client.query(sql, params, { fullResults: true });
      return {
        rows: res.rows || [],
        rowCount: res.rowCount ?? (res.rows ? res.rows.length : 0)
      };
    }
  };
}
__name(createNeonSqlDriver, "createNeonSqlDriver");
function mapUserRow(r) {
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    country: r.country,
    passwordHash: r.password_hash,
    role: r.role,
    isActive: Boolean(r.is_active),
    isTestUser: Boolean(r.is_test_user),
    accountStatus: r.account_status || "active",
    statusReason: r.status_reason || void 0,
    selectedPlanId: r.selected_plan_id || void 0,
    kyc: r.kyc || void 0,
    artistProfile: r.artist_profile || void 0,
    artistProfileStatus: r.artist_profile_status || "DRAFT",
    promoOptOut: Boolean(r.promo_opt_out),
    promoOptOutAt: r.promo_opt_out_at ? new Date(r.promo_opt_out_at).toISOString() : void 0,
    promoOptOutToken: r.promo_opt_out_token || void 0,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(mapUserRow, "mapUserRow");
async function dbGetUserByEmail(sql, email) {
  const res = await sql.query(`SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [email.trim()]);
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}
__name(dbGetUserByEmail, "dbGetUserByEmail");
async function dbGetUserById(sql, id) {
  const res = await sql.query(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [id]);
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}
__name(dbGetUserById, "dbGetUserById");
async function dbListUsers(sql) {
  const res = await sql.query(`SELECT * FROM users ORDER BY created_at DESC`);
  return res.rows.map(mapUserRow);
}
__name(dbListUsers, "dbListUsers");
async function dbUpsertUser(sql, user) {
  await sql.query(
    `INSERT INTO users (
       id, email, full_name, country, password_hash, role, is_active, is_test_user,
       account_status, status_reason, selected_plan_id, kyc, artist_profile, artist_profile_status,
       promo_opt_out, promo_opt_out_at, promo_opt_out_token, created_at, updated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,$17,$18,NOW())
     ON CONFLICT (id) DO UPDATE SET
       email = EXCLUDED.email,
       full_name = EXCLUDED.full_name,
       country = EXCLUDED.country,
       password_hash = EXCLUDED.password_hash,
       role = EXCLUDED.role,
       is_active = EXCLUDED.is_active,
       is_test_user = EXCLUDED.is_test_user,
       account_status = EXCLUDED.account_status,
       status_reason = EXCLUDED.status_reason,
       selected_plan_id = EXCLUDED.selected_plan_id,
       kyc = EXCLUDED.kyc,
       artist_profile = EXCLUDED.artist_profile,
       artist_profile_status = EXCLUDED.artist_profile_status,
       promo_opt_out = EXCLUDED.promo_opt_out,
       promo_opt_out_at = EXCLUDED.promo_opt_out_at,
       promo_opt_out_token = EXCLUDED.promo_opt_out_token,
       updated_at = NOW()`,
    [
      user.id,
      user.email.trim().toLowerCase(),
      user.fullName,
      user.country || "India",
      user.passwordHash,
      user.role || "artist",
      user.isActive !== false,
      Boolean(user.isTestUser),
      user.accountStatus || "active",
      user.statusReason || null,
      user.selectedPlanId || null,
      user.kyc ? JSON.stringify(user.kyc) : null,
      user.artistProfile ? JSON.stringify(user.artistProfile) : null,
      user.artistProfileStatus || "DRAFT",
      Boolean(user.promoOptOut),
      user.promoOptOutAt || null,
      user.promoOptOutToken || null,
      user.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
}
__name(dbUpsertUser, "dbUpsertUser");
async function dbDeleteUserByEmail(sql, email) {
  await sql.query(`DELETE FROM users WHERE LOWER(email) = LOWER($1)`, [email.trim()]);
}
__name(dbDeleteUserByEmail, "dbDeleteUserByEmail");
async function bootstrapSuperAdminIfNeeded(sql, env) {
  const saEmail = (env.SUPER_ADMIN_EMAIL || "").trim().toLowerCase();
  const saPass = (env.SUPER_ADMIN_PASSWORD || "").trim();
  const saName = (env.SUPER_ADMIN_NAME || "Rudraatma Super Admin").trim();
  if (!saEmail || !saPass) return null;
  const existing = await dbGetUserByEmail(sql, saEmail);
  if (existing) {
    if (existing.role !== "SUPER_ADMIN") {
      existing.role = "SUPER_ADMIN";
      existing.isActive = true;
      existing.accountStatus = "active";
      await dbUpsertUser(sql, existing);
    }
    return existing;
  }
  const user = {
    id: `usr_sa_${Date.now()}`,
    fullName: saName,
    email: saEmail,
    country: "India",
    passwordHash: await hashPassword(saPass),
    role: "SUPER_ADMIN",
    isActive: true,
    accountStatus: "active",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  await dbUpsertUser(sql, user);
  return user;
}
__name(bootstrapSuperAdminIfNeeded, "bootstrapSuperAdminIfNeeded");
async function dbSaveOtp(sql, record) {
  const key = `${record.purpose}:${record.email.toLowerCase()}`;
  await sql.query(
    `INSERT INTO otp_codes (key, email, purpose, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (key) DO UPDATE SET
       code_hash = EXCLUDED.code_hash,
       expires_at = EXCLUDED.expires_at,
       attempts = EXCLUDED.attempts,
       last_sent_at = EXCLUDED.last_sent_at`,
    [key, record.email.toLowerCase(), record.purpose, record.codeHash, record.expiresAt, record.attempts, record.lastSentAt]
  );
}
__name(dbSaveOtp, "dbSaveOtp");
async function dbGetOtp(sql, email, purpose) {
  const key = `${purpose}:${email.trim().toLowerCase()}`;
  const res = await sql.query(`SELECT * FROM otp_codes WHERE key = $1 LIMIT 1`, [key]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    email: r.email,
    codeHash: r.code_hash,
    expiresAt: Number(r.expires_at),
    attempts: Number(r.attempts),
    lastSentAt: Number(r.last_sent_at),
    purpose: r.purpose
  };
}
__name(dbGetOtp, "dbGetOtp");
async function dbDeleteOtp(sql, email, purpose) {
  const key = `${purpose}:${email.trim().toLowerCase()}`;
  await sql.query(`DELETE FROM otp_codes WHERE key = $1`, [key]);
}
__name(dbDeleteOtp, "dbDeleteOtp");
async function dbCheckIpRateLimit(sql, key, windowMs, maxRequests, now = Date.now()) {
  const res = await sql.query(`SELECT count, window_reset_at FROM auth_rate_limits WHERE key = $1 LIMIT 1`, [key]);
  const row = res.rows[0];
  if (!row || Number(row.window_reset_at) <= now) {
    const resetAt2 = now + windowMs;
    await sql.query(
      `INSERT INTO auth_rate_limits (key, count, locked_until, last_attempt, window_reset_at)
       VALUES ($1, 1, 0, $2, $3)
       ON CONFLICT (key) DO UPDATE SET count = 1, last_attempt = EXCLUDED.last_attempt, window_reset_at = EXCLUDED.window_reset_at`,
      [key, now, resetAt2]
    );
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt: resetAt2 };
  }
  const currentCount = Number(row.count || 0);
  const resetAt = Number(row.window_reset_at);
  if (currentCount >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt };
  }
  await sql.query(`UPDATE auth_rate_limits SET count = count + 1, last_attempt = $2 WHERE key = $1`, [key, now]);
  return { allowed: true, remaining: Math.max(0, maxRequests - (currentCount + 1)), resetAt };
}
__name(dbCheckIpRateLimit, "dbCheckIpRateLimit");
async function dbCheckOtpQuota(sql, email, purpose, windowMs, maxRequests, now = Date.now()) {
  const key = `otp_quota:${purpose}:${email.toLowerCase()}`;
  const res = await sql.query(`SELECT count, window_reset_at FROM auth_rate_limits WHERE key = $1 LIMIT 1`, [key]);
  const row = res.rows[0];
  if (!row || Number(row.window_reset_at) <= now) {
    return { allowed: true, retryAfterSeconds: 0, countInWindow: 0 };
  }
  const count = Number(row.count || 0);
  if (count >= maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((Number(row.window_reset_at) - now) / 1e3));
    return { allowed: false, retryAfterSeconds, countInWindow: count };
  }
  return { allowed: true, retryAfterSeconds: 0, countInWindow: count };
}
__name(dbCheckOtpQuota, "dbCheckOtpQuota");
async function dbRecordOtpQuota(sql, email, purpose, windowMs, now = Date.now()) {
  const key = `otp_quota:${purpose}:${email.toLowerCase()}`;
  const res = await sql.query(`SELECT count, window_reset_at FROM auth_rate_limits WHERE key = $1 LIMIT 1`, [key]);
  const row = res.rows[0];
  if (!row || Number(row.window_reset_at) <= now) {
    await sql.query(
      `INSERT INTO auth_rate_limits (key, count, locked_until, last_attempt, window_reset_at)
       VALUES ($1, 1, 0, $2, $3)
       ON CONFLICT (key) DO UPDATE SET count = 1, last_attempt = EXCLUDED.last_attempt, window_reset_at = EXCLUDED.window_reset_at`,
      [key, now, now + windowMs]
    );
  } else {
    await sql.query(`UPDATE auth_rate_limits SET count = count + 1, last_attempt = $2 WHERE key = $1`, [key, now]);
  }
}
__name(dbRecordOtpQuota, "dbRecordOtpQuota");
async function dbGetLoginAttempt(sql, email) {
  const key = `login_fail:${email.trim().toLowerCase()}`;
  const res = await sql.query(`SELECT count, locked_until, last_attempt FROM auth_rate_limits WHERE key = $1 LIMIT 1`, [key]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    count: Number(r.count || 0),
    lockedUntil: Number(r.locked_until || 0),
    lastAttempt: Number(r.last_attempt || 0)
  };
}
__name(dbGetLoginAttempt, "dbGetLoginAttempt");
async function dbSaveLoginAttempt(sql, email, attempt) {
  const key = `login_fail:${email.trim().toLowerCase()}`;
  await sql.query(
    `INSERT INTO auth_rate_limits (key, count, locked_until, last_attempt, window_reset_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (key) DO UPDATE SET
       count = EXCLUDED.count,
       locked_until = EXCLUDED.locked_until,
       last_attempt = EXCLUDED.last_attempt,
       window_reset_at = EXCLUDED.window_reset_at`,
    [key, attempt.count, attempt.lockedUntil, attempt.lastAttempt, attempt.lastAttempt + 15 * 60 * 1e3]
  );
}
__name(dbSaveLoginAttempt, "dbSaveLoginAttempt");
async function dbDeleteLoginAttempt(sql, email) {
  const key = `login_fail:${email.trim().toLowerCase()}`;
  await sql.query(`DELETE FROM auth_rate_limits WHERE key = $1`, [key]);
}
__name(dbDeleteLoginAttempt, "dbDeleteLoginAttempt");
async function dbSaveSession(sql, session) {
  await sql.query(
    `INSERT INTO sessions (token, user_id, expires_at, created_at_ms, last_seen_at_ms)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (token) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       expires_at = EXCLUDED.expires_at,
       created_at_ms = COALESCE(sessions.created_at_ms, EXCLUDED.created_at_ms),
       last_seen_at_ms = EXCLUDED.last_seen_at_ms`,
    [session.token, session.userId, session.expiresAt, session.createdAt || Date.now(), session.lastSeenAt || Date.now()]
  );
}
__name(dbSaveSession, "dbSaveSession");
async function dbGetSession(sql, token) {
  const res = await sql.query(`SELECT * FROM sessions WHERE token = $1 LIMIT 1`, [token]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    token: r.token,
    userId: r.user_id,
    expiresAt: Number(r.expires_at),
    createdAt: r.created_at_ms ? Number(r.created_at_ms) : Number(r.expires_at),
    lastSeenAt: r.last_seen_at_ms ? Number(r.last_seen_at_ms) : Number(r.expires_at)
  };
}
__name(dbGetSession, "dbGetSession");
async function dbDeleteSession(sql, token) {
  await sql.query(`DELETE FROM sessions WHERE token = $1`, [token]);
}
__name(dbDeleteSession, "dbDeleteSession");
async function dbDeleteUserSessions(sql, userId) {
  await sql.query(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
}
__name(dbDeleteUserSessions, "dbDeleteUserSessions");
async function dbListActiveSessions(sql, now = Date.now()) {
  const res = await sql.query(
    `SELECT token, user_id, expires_at, created_at_ms, last_seen_at_ms
     FROM sessions
     WHERE expires_at > $1
     ORDER BY COALESCE(last_seen_at_ms, expires_at) DESC`,
    [now]
  );
  return res.rows.map((r) => ({
    token: r.token,
    userId: r.user_id,
    expiresAt: Number(r.expires_at),
    createdAt: r.created_at_ms ? Number(r.created_at_ms) : Number(r.expires_at),
    lastSeenAt: r.last_seen_at_ms ? Number(r.last_seen_at_ms) : Number(r.expires_at)
  }));
}
__name(dbListActiveSessions, "dbListActiveSessions");
async function dbListLoginAttempts(sql) {
  const res = await sql.query(
    `SELECT key, count, locked_until, last_attempt
     FROM auth_rate_limits
     WHERE key LIKE 'login_fail:%'
     ORDER BY last_attempt DESC`
  );
  return res.rows.map((r) => ({
    key: String(r.key),
    email: String(r.key).replace(/^login_fail:/, ""),
    count: Number(r.count || 0),
    lockedUntil: Number(r.locked_until || 0),
    lastAttempt: Number(r.last_attempt || 0)
  }));
}
__name(dbListLoginAttempts, "dbListLoginAttempts");
async function dbGetDashboard(sql, user) {
  const res = await sql.query(`SELECT data FROM user_dashboards WHERE user_id = $1 LIMIT 1`, [user.id]);
  if (res.rows[0]?.data) {
    const parsed = res.rows[0].data;
    return {
      ...createEmptyDashboard(user),
      ...parsed
    };
  }
  return createEmptyDashboard(user);
}
__name(dbGetDashboard, "dbGetDashboard");
async function dbListDashboards(sql) {
  const res = await sql.query(`SELECT user_id, data FROM user_dashboards`);
  return res.rows.map((r) => ({
    userId: r.user_id,
    data: r.data
  }));
}
__name(dbListDashboards, "dbListDashboards");
async function dbSaveDashboard(sql, userId, data) {
  await sql.query(
    `INSERT INTO user_dashboards (user_id, data, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
    [userId, JSON.stringify(data)]
  );
}
__name(dbSaveDashboard, "dbSaveDashboard");
function mapOrderRow(r) {
  return {
    orderId: r.order_id,
    userId: r.user_id,
    userEmail: r.user_email,
    userName: r.user_name,
    planId: r.plan_id,
    planName: r.plan_name,
    planType: r.plan_type,
    amount: Number(r.amount),
    amountPaise: Number(r.amount_paise),
    currency: r.currency || "INR",
    status: r.status,
    recurringConsent: Boolean(r.recurring_consent),
    autoRenew: Boolean(r.auto_renew),
    paymentId: r.payment_id || void 0,
    signature: r.signature || void 0,
    failureReason: r.failure_reason || void 0,
    createdAt: new Date(r.created_at).toISOString(),
    paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : void 0,
    isTestMode: Boolean(r.is_test_mode),
    refundedAt: r.refunded_at ? new Date(r.refunded_at).toISOString() : void 0,
    refundReason: r.refund_reason || void 0
  };
}
__name(mapOrderRow, "mapOrderRow");
async function dbSaveOrder(sql, order2) {
  await sql.query(
    `INSERT INTO razorpay_orders (
       order_id, user_id, user_email, user_name, plan_id, plan_name, plan_type,
       amount, amount_paise, currency, status, recurring_consent, auto_renew,
       payment_id, signature, failure_reason, created_at, paid_at, is_test_mode,
       refunded_at, refund_reason
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
     ON CONFLICT (order_id) DO UPDATE SET
       status = EXCLUDED.status,
       auto_renew = EXCLUDED.auto_renew,
       payment_id = EXCLUDED.payment_id,
       signature = EXCLUDED.signature,
       failure_reason = EXCLUDED.failure_reason,
       paid_at = EXCLUDED.paid_at,
       refunded_at = EXCLUDED.refunded_at,
       refund_reason = EXCLUDED.refund_reason`,
    [
      order2.orderId,
      order2.userId,
      order2.userEmail,
      order2.userName,
      order2.planId,
      order2.planName,
      order2.planType,
      order2.amount,
      order2.amountPaise,
      order2.currency,
      order2.status,
      order2.recurringConsent,
      order2.autoRenew,
      order2.paymentId || null,
      order2.signature || null,
      order2.failureReason || null,
      order2.createdAt,
      order2.paidAt || null,
      order2.isTestMode,
      order2.refundedAt || null,
      order2.refundReason || null
    ]
  );
}
__name(dbSaveOrder, "dbSaveOrder");
async function dbGetOrderById(sql, orderId) {
  const res = await sql.query(`SELECT * FROM razorpay_orders WHERE order_id = $1 LIMIT 1`, [orderId]);
  return res.rows[0] ? mapOrderRow(res.rows[0]) : null;
}
__name(dbGetOrderById, "dbGetOrderById");
async function dbListOrders(sql, userId) {
  const res = userId ? await sql.query(`SELECT * FROM razorpay_orders WHERE user_id = $1 ORDER BY created_at DESC`, [userId]) : await sql.query(`SELECT * FROM razorpay_orders ORDER BY created_at DESC LIMIT 500`);
  return res.rows.map(mapOrderRow);
}
__name(dbListOrders, "dbListOrders");
async function dbTryRecordWebhookEvent(sql, eventId, eventType) {
  const res = await sql.query(
    `INSERT INTO razorpay_webhook_events (event_id, event_type)
     VALUES ($1, $2)
     ON CONFLICT (event_id) DO NOTHING
     RETURNING event_id`,
    [eventId, eventType]
  );
  return res.rows.length > 0;
}
__name(dbTryRecordWebhookEvent, "dbTryRecordWebhookEvent");
async function dbSaveNotification(sql, notif) {
  await sql.query(
    `INSERT INTO notifications (
       id, recipient_user_id, release_id, notification_type, title, message,
       admin_reason, release_title, artist_name, artwork_url, created_at, expires_at, read_at, dismissed_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (id) DO UPDATE SET
       read_at = EXCLUDED.read_at,
       dismissed_at = EXCLUDED.dismissed_at`,
    [
      notif.id,
      notif.recipient_user_id,
      notif.release_id,
      notif.notification_type,
      notif.title,
      notif.message,
      notif.admin_reason || null,
      notif.release_title,
      notif.artist_name,
      notif.artwork_url || null,
      notif.created_at,
      notif.expires_at,
      notif.read_at || null,
      notif.dismissed_at || null
    ]
  );
}
__name(dbSaveNotification, "dbSaveNotification");
async function dbGetNotificationById(sql, id) {
  const res = await sql.query(`SELECT * FROM notifications WHERE id = $1 LIMIT 1`, [id]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    recipient_user_id: r.recipient_user_id,
    release_id: r.release_id,
    notification_type: r.notification_type,
    title: r.title,
    message: r.message,
    admin_reason: r.admin_reason || void 0,
    release_title: r.release_title,
    artist_name: r.artist_name,
    artwork_url: r.artwork_url || void 0,
    created_at: new Date(r.created_at).toISOString(),
    expires_at: Number(r.expires_at),
    read_at: r.read_at ? new Date(r.read_at).toISOString() : void 0,
    dismissed_at: r.dismissed_at ? new Date(r.dismissed_at).toISOString() : void 0
  };
}
__name(dbGetNotificationById, "dbGetNotificationById");
async function dbListNotificationsForUser(sql, userId) {
  const res = await sql.query(
    `SELECT * FROM notifications WHERE recipient_user_id = $1 ORDER BY created_at DESC LIMIT 200`,
    [userId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    recipient_user_id: r.recipient_user_id,
    release_id: r.release_id,
    notification_type: r.notification_type,
    title: r.title,
    message: r.message,
    admin_reason: r.admin_reason || void 0,
    release_title: r.release_title,
    artist_name: r.artist_name,
    artwork_url: r.artwork_url || void 0,
    created_at: new Date(r.created_at).toISOString(),
    expires_at: Number(r.expires_at),
    read_at: r.read_at ? new Date(r.read_at).toISOString() : void 0,
    dismissed_at: r.dismissed_at ? new Date(r.dismissed_at).toISOString() : void 0
  }));
}
__name(dbListNotificationsForUser, "dbListNotificationsForUser");
async function dbSaveAuditLog(sql, log) {
  await sql.query(
    `INSERT INTO audit_logs (id, actor_email, actor_role, action, entity_type, entity_id, details, timestamp)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (id) DO NOTHING`,
    [log.id, log.actorEmail, log.actorRole, log.action, log.entityType, log.entityId, log.details, log.timestamp]
  );
}
__name(dbSaveAuditLog, "dbSaveAuditLog");
async function dbListAuditLogs(sql, limit = 500) {
  const res = await sql.query(`SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    actorEmail: r.actor_email,
    actorRole: r.actor_role,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    details: r.details,
    timestamp: new Date(r.timestamp).toISOString()
  }));
}
__name(dbListAuditLogs, "dbListAuditLogs");
async function dbSavePlatformSetting(sql, key, value) {
  await sql.query(
    `INSERT INTO platform_settings (key, value, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, JSON.stringify(value)]
  );
}
__name(dbSavePlatformSetting, "dbSavePlatformSetting");
async function dbGetPlatformSetting(sql, key) {
  const res = await sql.query(`SELECT value FROM platform_settings WHERE key = $1 LIMIT 1`, [key]);
  return res.rows[0]?.value !== void 0 ? res.rows[0].value : null;
}
__name(dbGetPlatformSetting, "dbGetPlatformSetting");
async function dbGetPlatformSettings(sql) {
  const stored = await dbGetPlatformSetting(sql, "platform_settings");
  return { ...DEFAULT_PLATFORM_SETTINGS, ...stored || {} };
}
__name(dbGetPlatformSettings, "dbGetPlatformSettings");
async function dbInsertUploadedFile(sql, params) {
  await sql.query(
    `INSERT INTO uploaded_files (id, user_id, category, original_name, mime_type, size_bytes, storage_provider, storage_key, file_bytes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      params.id,
      params.userId,
      params.category,
      params.originalName,
      params.mimeType,
      params.sizeBytes,
      params.storageProvider,
      params.storageKey,
      params.fileBytes
    ]
  );
}
__name(dbInsertUploadedFile, "dbInsertUploadedFile");
async function dbGetUploadedFile(sql, fileId) {
  const res = await sql.query(
    `SELECT id, user_id, category, original_name, mime_type, size_bytes, storage_provider, storage_key, file_bytes
     FROM uploaded_files WHERE id = $1 LIMIT 1`,
    [fileId]
  );
  const r = res.rows[0];
  if (!r) return null;
  let bytes = null;
  if (r.file_bytes instanceof Uint8Array) {
    bytes = r.file_bytes;
  } else if (typeof r.file_bytes === "string" && r.file_bytes.startsWith("\\x")) {
    const hex = r.file_bytes.slice(2);
    bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
    }
  } else if (Array.isArray(r.file_bytes)) {
    bytes = new Uint8Array(r.file_bytes);
  }
  return {
    id: String(r.id),
    userId: String(r.user_id),
    category: String(r.category),
    originalName: String(r.original_name),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes || 0),
    storageProvider: String(r.storage_provider),
    storageKey: String(r.storage_key),
    fileBytes: bytes
  };
}
__name(dbGetUploadedFile, "dbGetUploadedFile");
async function dbSaveDriveConnection(sql, conn) {
  await sql.query(
    `INSERT INTO drive_connections (user_id, access_token, email, display_name, photo_url, connected_at)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (user_id) DO UPDATE SET
       access_token = EXCLUDED.access_token,
       email = EXCLUDED.email,
       display_name = EXCLUDED.display_name,
       photo_url = EXCLUDED.photo_url,
       connected_at = EXCLUDED.connected_at`,
    [conn.userId, conn.accessToken, conn.email || null, conn.displayName || null, conn.photoUrl || null, conn.connectedAt]
  );
}
__name(dbSaveDriveConnection, "dbSaveDriveConnection");
async function dbGetDriveConnection(sql, userId) {
  const res = await sql.query(`SELECT * FROM drive_connections WHERE user_id = $1 LIMIT 1`, [userId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    userId: r.user_id,
    accessToken: r.access_token,
    email: r.email || void 0,
    displayName: r.display_name || void 0,
    photoUrl: r.photo_url || void 0,
    connectedAt: Number(r.connected_at)
  };
}
__name(dbGetDriveConnection, "dbGetDriveConnection");
async function dbDeleteDriveConnection(sql, userId) {
  await sql.query(`DELETE FROM drive_connections WHERE user_id = $1`, [userId]);
}
__name(dbDeleteDriveConnection, "dbDeleteDriveConnection");
async function dbSaveGmailConnection(sql, conn) {
  await sql.query(
    `INSERT INTO gmail_connections (user_id, access_token, refresh_token, expiry_date, email, display_name, photo_url, connected_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (user_id) DO UPDATE SET
       access_token = EXCLUDED.access_token,
       refresh_token = COALESCE(EXCLUDED.refresh_token, gmail_connections.refresh_token),
       expiry_date = EXCLUDED.expiry_date,
       email = EXCLUDED.email,
       display_name = EXCLUDED.display_name,
       photo_url = EXCLUDED.photo_url,
       connected_at = EXCLUDED.connected_at`,
    [
      conn.userId,
      conn.accessToken,
      conn.refreshToken || null,
      conn.expiryDate ?? null,
      conn.email || null,
      conn.displayName || null,
      conn.photoUrl || null,
      conn.connectedAt
    ]
  );
}
__name(dbSaveGmailConnection, "dbSaveGmailConnection");
async function dbGetGmailConnection(sql, userId) {
  const res = await sql.query(`SELECT * FROM gmail_connections WHERE user_id = $1 LIMIT 1`, [userId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    userId: r.user_id,
    accessToken: r.access_token,
    refreshToken: r.refresh_token || void 0,
    expiryDate: r.expiry_date !== null && r.expiry_date !== void 0 ? Number(r.expiry_date) : void 0,
    email: r.email || void 0,
    displayName: r.display_name || void 0,
    photoUrl: r.photo_url || void 0,
    connectedAt: Number(r.connected_at)
  };
}
__name(dbGetGmailConnection, "dbGetGmailConnection");
async function dbDeleteGmailConnection(sql, userId) {
  await sql.query(`DELETE FROM gmail_connections WHERE user_id = $1`, [userId]);
}
__name(dbDeleteGmailConnection, "dbDeleteGmailConnection");
async function dbSaveOAuthState(sql, record) {
  const now = Date.now();
  await sql.query(`DELETE FROM oauth_states WHERE expires_at <= $1`, [now]);
  await sql.query(
    `INSERT INTO oauth_states (state, user_id, provider, redirect_uri, app_origin, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (state) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       provider = EXCLUDED.provider,
       redirect_uri = EXCLUDED.redirect_uri,
       app_origin = EXCLUDED.app_origin,
       expires_at = EXCLUDED.expires_at`,
    [record.state, record.userId, record.provider, record.redirectUri, record.appOrigin || null, record.expiresAt]
  );
}
__name(dbSaveOAuthState, "dbSaveOAuthState");
async function dbConsumeOAuthState(sql, state, provider) {
  if (!state || !provider) return null;
  const res = await sql.query(
    `DELETE FROM oauth_states
     WHERE state = $1 AND provider = $2
     RETURNING state, user_id, provider, redirect_uri, app_origin, expires_at`,
    [state, provider]
  );
  const row = res.rows[0];
  if (!row) return null;
  const expiresAt = Number(row.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  return {
    state: row.state,
    userId: row.user_id,
    provider: row.provider,
    redirectUri: row.redirect_uri,
    appOrigin: row.app_origin || void 0,
    expiresAt
  };
}
__name(dbConsumeOAuthState, "dbConsumeOAuthState");
async function dbSaveYoutubeConnection(sql, conn) {
  await sql.query(
    `INSERT INTO youtube_connections (
       user_id, access_token, refresh_token, token_type, scope, expiry_date,
       channel_id, channel_title, channel_thumbnail, channel_custom_url,
       subscriber_count, video_count, view_count, status, last_error, connected_at, updated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       access_token = EXCLUDED.access_token,
       refresh_token = COALESCE(NULLIF(EXCLUDED.refresh_token, ''), youtube_connections.refresh_token),
       token_type = COALESCE(EXCLUDED.token_type, youtube_connections.token_type),
       scope = COALESCE(EXCLUDED.scope, youtube_connections.scope),
       expiry_date = COALESCE(EXCLUDED.expiry_date, youtube_connections.expiry_date),
       channel_id = COALESCE(EXCLUDED.channel_id, youtube_connections.channel_id),
       channel_title = COALESCE(EXCLUDED.channel_title, youtube_connections.channel_title),
       channel_thumbnail = COALESCE(EXCLUDED.channel_thumbnail, youtube_connections.channel_thumbnail),
       channel_custom_url = COALESCE(EXCLUDED.channel_custom_url, youtube_connections.channel_custom_url),
       subscriber_count = COALESCE(EXCLUDED.subscriber_count, youtube_connections.subscriber_count),
       video_count = COALESCE(EXCLUDED.video_count, youtube_connections.video_count),
       view_count = COALESCE(EXCLUDED.view_count, youtube_connections.view_count),
       status = EXCLUDED.status,
       last_error = EXCLUDED.last_error,
       connected_at = EXCLUDED.connected_at,
       updated_at = NOW()`,
    [
      conn.userId,
      conn.accessToken,
      conn.refreshToken || null,
      conn.tokenType || null,
      conn.scope || null,
      conn.expiryDate ?? null,
      conn.channelId || null,
      conn.channelTitle || null,
      conn.channelThumbnail || null,
      conn.channelCustomUrl || null,
      conn.subscriberCount ?? null,
      conn.videoCount ?? null,
      conn.viewCount ?? null,
      conn.status || "connected",
      conn.lastError || null,
      conn.connectedAt
    ]
  );
}
__name(dbSaveYoutubeConnection, "dbSaveYoutubeConnection");
async function dbGetYoutubeConnection(sql, userId) {
  const res = await sql.query(`SELECT * FROM youtube_connections WHERE user_id = $1 LIMIT 1`, [userId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    userId: r.user_id,
    accessToken: r.access_token,
    refreshToken: r.refresh_token || void 0,
    tokenType: r.token_type || void 0,
    scope: r.scope || void 0,
    expiryDate: r.expiry_date !== null && r.expiry_date !== void 0 ? Number(r.expiry_date) : void 0,
    channelId: r.channel_id || void 0,
    channelTitle: r.channel_title || void 0,
    channelThumbnail: r.channel_thumbnail || void 0,
    channelCustomUrl: r.channel_custom_url || void 0,
    subscriberCount: r.subscriber_count !== null && r.subscriber_count !== void 0 ? Number(r.subscriber_count) : void 0,
    videoCount: r.video_count !== null && r.video_count !== void 0 ? Number(r.video_count) : void 0,
    viewCount: r.view_count !== null && r.view_count !== void 0 ? Number(r.view_count) : void 0,
    status: r.status || "connected",
    lastError: r.last_error || void 0,
    connectedAt: Number(r.connected_at),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : void 0
  };
}
__name(dbGetYoutubeConnection, "dbGetYoutubeConnection");
async function dbDeleteYoutubeConnection(sql, userId) {
  await sql.query(`DELETE FROM youtube_connections WHERE user_id = $1`, [userId]);
}
__name(dbDeleteYoutubeConnection, "dbDeleteYoutubeConnection");
async function dbQueueEmailJob(sql, job) {
  await sql.query(
    `INSERT INTO email_queue (id, recipient_email, subject, purpose, payload, status, attempts, last_error, sent_at)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,1,$7,$8)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       attempts = email_queue.attempts + 1,
       last_error = EXCLUDED.last_error,
       sent_at = EXCLUDED.sent_at`,
    [
      job.id,
      job.recipientEmail,
      job.subject,
      job.purpose,
      JSON.stringify(job.payload || {}),
      job.status,
      job.lastError || null,
      job.status === "SENT" ? (/* @__PURE__ */ new Date()).toISOString() : null
    ]
  );
}
__name(dbQueueEmailJob, "dbQueueEmailJob");
async function dbGetEmailQueueStats(sql) {
  const [counts, recent] = await Promise.all([
    sql.query(`SELECT status, COUNT(*)::int AS cnt FROM email_queue GROUP BY status`),
    sql.query(
      `SELECT id, recipient_email, subject, purpose, status, attempts, last_error, created_at, sent_at FROM email_queue ORDER BY created_at DESC LIMIT 20`
    )
  ]);
  let queued = 0, sent = 0, failed = 0;
  for (const r of counts.rows) {
    if (r.status === "QUEUED") queued = Number(r.cnt);
    else if (r.status === "SENT") sent = Number(r.cnt);
    else if (r.status === "FAILED") failed = Number(r.cnt);
  }
  return {
    queued,
    sent,
    failed,
    recent: recent.rows.map((r) => ({
      id: r.id,
      recipientEmail: r.recipient_email,
      subject: r.subject,
      purpose: r.purpose,
      status: r.status,
      attempts: Number(r.attempts || 0),
      lastError: r.last_error || void 0,
      createdAt: new Date(r.created_at).toISOString(),
      sentAt: r.sent_at ? new Date(r.sent_at).toISOString() : void 0
    }))
  };
}
__name(dbGetEmailQueueStats, "dbGetEmailQueueStats");
async function dbSaveLedgerEntry(sql, entry) {
  await sql.query(
    `INSERT INTO financial_ledger_entries (id, user_id, entry_type, amount_inr, status, reference_id, statement_month, description, source, created_by, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, amount_inr = EXCLUDED.amount_inr, description = EXCLUDED.description, updated_at = NOW()`,
    [
      entry.id,
      entry.userId,
      entry.entryType,
      entry.amountINR,
      entry.status,
      entry.referenceId || null,
      entry.statementMonth || null,
      entry.description,
      entry.source || "dsp_statement",
      entry.createdBy || null,
      entry.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
}
__name(dbSaveLedgerEntry, "dbSaveLedgerEntry");
async function dbGetLedgerEntries(sql, userId) {
  const res = userId ? await sql.query(`SELECT * FROM financial_ledger_entries WHERE user_id = $1 ORDER BY created_at DESC LIMIT 500`, [userId]) : await sql.query(`SELECT * FROM financial_ledger_entries ORDER BY created_at DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    entryType: r.entry_type,
    amountINR: Number(r.amount_inr || 0),
    status: r.status,
    referenceId: r.reference_id || void 0,
    statementMonth: r.statement_month || void 0,
    description: r.description,
    source: r.source,
    createdBy: r.created_by || void 0,
    createdAt: new Date(r.created_at).toISOString()
  }));
}
__name(dbGetLedgerEntries, "dbGetLedgerEntries");
async function dbSaveVerifiedRoyaltyStatement(sql, stmt) {
  await sql.query(
    `INSERT INTO verified_royalty_statements (id, user_id, month, month_label, status, gross_royalty, net_royalty, streams, dsp_breakdown, statement_ref, payout_date, verified_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12)
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, gross_royalty = EXCLUDED.gross_royalty, net_royalty = EXCLUDED.net_royalty, streams = EXCLUDED.streams, dsp_breakdown = EXCLUDED.dsp_breakdown`,
    [
      stmt.id,
      stmt.userId,
      stmt.month,
      stmt.monthLabel,
      stmt.status,
      stmt.grossRoyalty,
      stmt.netRoyalty,
      stmt.streams,
      JSON.stringify(stmt.dspBreakdown || {}),
      stmt.statementRef || stmt.id,
      stmt.payoutDate || null,
      stmt.verifiedBy || null
    ]
  );
}
__name(dbSaveVerifiedRoyaltyStatement, "dbSaveVerifiedRoyaltyStatement");
async function dbGetVerifiedRoyaltyStatements(sql, userId) {
  const res = userId ? await sql.query(`SELECT * FROM verified_royalty_statements WHERE user_id = $1 ORDER BY month DESC`, [userId]) : await sql.query(`SELECT * FROM verified_royalty_statements ORDER BY month DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    month: r.month,
    monthLabel: r.month_label,
    status: r.status,
    grossRoyalty: Number(r.gross_royalty || 0),
    netRoyalty: Number(r.net_royalty || 0),
    streams: Number(r.streams || 0),
    dspBreakdown: r.dsp_breakdown || {},
    statementId: r.statement_ref || r.id,
    payoutDate: r.payout_date || void 0,
    verifiedBy: r.verified_by || void 0,
    createdAt: new Date(r.created_at).toISOString()
  }));
}
__name(dbGetVerifiedRoyaltyStatements, "dbGetVerifiedRoyaltyStatements");
async function dbSavePayoutRequest(sql, payout) {
  await sql.query(
    `INSERT INTO payout_requests (id, user_id, amount_inr, method, details, reference, status, processed_by, notes, processed_at, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, processed_by = EXCLUDED.processed_by, notes = EXCLUDED.notes, processed_at = EXCLUDED.processed_at`,
    [
      payout.id,
      payout.userId,
      payout.amountINR,
      payout.method,
      payout.details || "",
      payout.reference,
      payout.status,
      payout.processedBy || null,
      payout.notes || null,
      payout.processedAt || null,
      payout.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
}
__name(dbSavePayoutRequest, "dbSavePayoutRequest");
async function dbGetPayoutRequests(sql, userId) {
  const res = userId ? await sql.query(`SELECT * FROM payout_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200`, [userId]) : await sql.query(`SELECT * FROM payout_requests ORDER BY created_at DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    amountINR: Number(r.amount_inr || 0),
    method: r.method,
    details: r.details || "",
    reference: r.reference,
    status: r.status,
    processedBy: r.processed_by || void 0,
    notes: r.notes || void 0,
    processedAt: r.processed_at ? new Date(r.processed_at).toISOString() : void 0,
    createdAt: new Date(r.created_at).toISOString()
  }));
}
__name(dbGetPayoutRequests, "dbGetPayoutRequests");
async function computeRealFinancialSummary(sql, userId) {
  try {
    const [entries, statements, payouts] = await Promise.all([
      dbGetLedgerEntries(sql, userId),
      dbGetVerifiedRoyaltyStatements(sql, userId),
      dbGetPayoutRequests(sql, userId)
    ]);
    let clearedCredits = 0;
    let pendingRoyaltyHold = 0;
    let settledPayouts = 0;
    let pendingPayouts = 0;
    for (const e of entries) {
      const amt = Number(e.amountINR || 0);
      const t = String(e.entryType || "").toUpperCase();
      const s = String(e.status || "").toUpperCase();
      if ((t === "ROYALTY_CREDIT" || t === "ROYALTY_CLEARED") && (s === "CLEARED" || s === "COMPLETED" || !s)) {
        clearedCredits += amt;
      } else if (t === "ROYALTY_CREDIT" && s === "PENDING" || t === "ROYALTY_PENDING" || t === "ROYALTY_PROJECTED") {
        pendingRoyaltyHold += amt;
      } else if ((t === "ADJUSTMENT_CREDIT" || t === "ADJUSTMENT") && (s === "CLEARED" || !s)) {
        if (amt >= 0) clearedCredits += amt;
        else settledPayouts += Math.abs(amt);
      } else if (t === "ADJUSTMENT_DEBIT" && (s === "CLEARED" || !s)) {
        settledPayouts += Math.abs(amt);
      } else if (t === "PAYOUT_SETTLED" || t === "PAYOUT_SUCCESS") {
        settledPayouts += Math.abs(amt);
      } else if (t === "PAYOUT_PENDING") {
        pendingPayouts += Math.abs(amt);
      }
    }
    const clearedBalance = Math.max(0, Math.round((clearedCredits - settledPayouts - pendingPayouts) * 100) / 100);
    const completedPayouts = payouts.filter((p) => p.status === "Completed");
    const lastPayout = completedPayouts.length > 0 ? Number(completedPayouts[0].amountINR || 0) : 0;
    const monthlyRoyalties = statements.map((s) => {
      const dsp = s.dspBreakdown || {};
      return {
        month: s.month,
        monthLabel: s.monthLabel,
        grossRoyalty: Number(s.grossRoyalty || 0),
        netRoyalty: Number(s.netRoyalty || 0),
        streams: Number(s.streams || 0),
        spotify: Number(dsp.spotify || 0),
        appleMusic: Number(dsp.appleMusic || 0),
        youtubeMusic: Number(dsp.youtubeMusic || 0),
        jioSaavn: Number(dsp.jioSaavn || 0),
        amazonMusic: Number(dsp.amazonMusic || 0),
        otherDSPs: Number(dsp.otherDSPs || 0),
        status: s.status || "Cleared",
        statementId: s.statementId || s.id,
        payoutDate: s.payoutDate
      };
    });
    const totalNet = monthlyRoyalties.reduce((s, r) => s + r.netRoyalty, 0);
    const totalStreams = monthlyRoyalties.reduce((s, r) => s + r.streams, 0);
    const dspTotals = {
      Spotify: monthlyRoyalties.reduce((s, r) => s + r.spotify, 0),
      "Apple Music": monthlyRoyalties.reduce((s, r) => s + r.appleMusic, 0),
      "YouTube Music": monthlyRoyalties.reduce((s, r) => s + r.youtubeMusic, 0),
      JioSaavn: monthlyRoyalties.reduce((s, r) => s + r.jioSaavn, 0),
      "Amazon Music": monthlyRoyalties.reduce((s, r) => s + r.amazonMusic, 0),
      "Other DSPs": monthlyRoyalties.reduce((s, r) => s + r.otherDSPs, 0)
    };
    const colors = {
      Spotify: "#1DB954",
      "Apple Music": "#FA243C",
      "YouTube Music": "#FF0000",
      JioSaavn: "#2BC5B4",
      "Amazon Music": "#00A8E1",
      "Other DSPs": "#8B5CF6"
    };
    const dspBreakdown = totalNet > 0 ? Object.entries(dspTotals).filter(([, v2]) => v2 > 0).map(([name, royalties]) => ({
      name,
      royalties: Math.round(royalties * 100) / 100,
      streams: Math.round(royalties / totalNet * totalStreams),
      percentage: Math.round(royalties / totalNet * 1e3) / 10,
      color: colors[name] || "#64748b"
    })) : [];
    const transactions = [
      ...payouts.map((p) => ({
        id: p.id,
        type: "Payout",
        amount: Number(p.amountINR || 0),
        description: `Payout (${p.method}) - ${p.details || p.reference}`,
        status: p.status === "Completed" ? "Completed" : "Processing",
        reference: p.reference,
        date: String(p.createdAt || "").split("T")[0]
      })),
      ...entries.filter((e) => {
        const t = String(e.entryType || "").toUpperCase();
        return t === "ROYALTY_CREDIT" || t === "ROYALTY_CLEARED" || t === "ROYALTY_PENDING" || t.startsWith("ADJUSTMENT");
      }).map((e) => {
        const t = String(e.entryType || "").toUpperCase();
        const s = String(e.status || "").toUpperCase();
        const amt = Number(e.amountINR || 0);
        return {
          id: e.id,
          type: t === "ADJUSTMENT_DEBIT" || amt < 0 ? "Debit" : "Credit",
          amount: Math.abs(amt),
          description: e.description,
          status: s === "CLEARED" || s === "COMPLETED" || t === "ROYALTY_CLEARED" ? "Completed" : "Processing",
          reference: e.referenceId || e.statementMonth || e.id,
          date: String(e.createdAt || "").split("T")[0]
        };
      })
    ].slice(0, 100);
    return {
      clearedBalance,
      pendingRoyaltyHold: Math.round(pendingRoyaltyHold * 100) / 100,
      pendingPayouts: Math.round(pendingPayouts * 100) / 100,
      settledPayouts: Math.round(settledPayouts * 100) / 100,
      lastPayout,
      monthlyRoyalties,
      dspBreakdown,
      payouts,
      ledgerEntries: entries,
      transactions,
      dataUnavailable: false
    };
  } catch {
    return {
      clearedBalance: 0,
      pendingRoyaltyHold: 0,
      pendingPayouts: 0,
      settledPayouts: 0,
      lastPayout: 0,
      monthlyRoyalties: [],
      dspBreakdown: [],
      payouts: [],
      ledgerEntries: [],
      transactions: [],
      dataUnavailable: true
    };
  }
}
__name(computeRealFinancialSummary, "computeRealFinancialSummary");
async function dbSaveArtistProfileSubmission(sql, record) {
  await sql.query(
    `INSERT INTO artist_profile_submissions (
       id, user_id, user_email, status, completion_percent, profile_data,
       review_notes, rejection_reason, reviewed_by, submitted_at, reviewed_at, updated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       status = EXCLUDED.status,
       completion_percent = EXCLUDED.completion_percent,
       profile_data = EXCLUDED.profile_data,
       review_notes = EXCLUDED.review_notes,
       rejection_reason = EXCLUDED.rejection_reason,
       reviewed_by = EXCLUDED.reviewed_by,
       submitted_at = COALESCE(EXCLUDED.submitted_at, artist_profile_submissions.submitted_at),
       reviewed_at = EXCLUDED.reviewed_at,
       updated_at = NOW()`,
    [
      record.id,
      record.userId,
      record.userEmail,
      record.status,
      record.completionPercent,
      JSON.stringify(record.profileData || {}),
      record.reviewNotes || null,
      record.rejectionReason || null,
      record.reviewedBy || null,
      record.submittedAt || null,
      record.reviewedAt || null
    ]
  );
}
__name(dbSaveArtistProfileSubmission, "dbSaveArtistProfileSubmission");
async function dbGetArtistProfileSubmission(sql, userId) {
  const res = await sql.query(`SELECT * FROM artist_profile_submissions WHERE user_id = $1 LIMIT 1`, [userId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    status: r.status,
    completionPercent: Number(r.completion_percent || 0),
    profileData: r.profile_data || {},
    reviewNotes: r.review_notes || void 0,
    rejectionReason: r.rejection_reason || void 0,
    reviewedBy: r.reviewed_by || void 0,
    submittedAt: r.submitted_at ? new Date(r.submitted_at).toISOString() : void 0,
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : void 0,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(dbGetArtistProfileSubmission, "dbGetArtistProfileSubmission");
async function dbListArtistProfileSubmissions(sql, status) {
  const res = status ? await sql.query(`SELECT * FROM artist_profile_submissions WHERE status = $1 ORDER BY updated_at DESC`, [status]) : await sql.query(`SELECT * FROM artist_profile_submissions ORDER BY updated_at DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    status: r.status,
    completionPercent: Number(r.completion_percent || 0),
    profileData: r.profile_data || {},
    reviewNotes: r.review_notes || void 0,
    rejectionReason: r.rejection_reason || void 0,
    reviewedBy: r.reviewed_by || void 0,
    submittedAt: r.submitted_at ? new Date(r.submitted_at).toISOString() : void 0,
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : void 0,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
  }));
}
__name(dbListArtistProfileSubmissions, "dbListArtistProfileSubmissions");
async function dbListPromotions(sql) {
  await sql.query(`UPDATE promotional_allocations SET status = 'EXPIRED' WHERE status = 'ACTIVE' AND expires_at <= NOW()`);
  const res = await sql.query(`SELECT * FROM promotional_allocations ORDER BY slot_number ASC`);
  return res.rows.map((r) => ({
    id: r.id,
    slotNumber: Number(r.slot_number),
    userId: r.user_id,
    userEmail: r.user_email,
    artistName: r.artist_name,
    planId: r.plan_id,
    status: r.status,
    approvedBy: r.approved_by,
    grantedAt: new Date(r.granted_at).toISOString(),
    expiresAt: new Date(r.expires_at).toISOString(),
    revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : void 0,
    revokedBy: r.revoked_by || void 0,
    notes: r.notes || void 0
  }));
}
__name(dbListPromotions, "dbListPromotions");
async function dbClaimFirst10PromoSlot(sql, params) {
  const durationDays = params.durationDays || 30;
  const maxSlots = params.maxSlots || 10;
  const expiresAt = new Date(Date.now() + durationDays * 24 * 3600 * 1e3).toISOString();
  const existing = await sql.query(`SELECT * FROM promotional_allocations WHERE user_id = $1 LIMIT 1`, [params.userId]);
  if (existing.rows.length > 0) {
    return { claimed: false, reason: "Artist has already received a First-10 promotional allocation." };
  }
  const occupied = await sql.query(`SELECT slot_number FROM promotional_allocations WHERE status != 'REVOKED'`);
  const usedSlots = new Set(occupied.rows.map((r2) => Number(r2.slot_number)));
  if (usedSlots.size >= maxSlots) {
    return { claimed: false, reason: `All ${maxSlots} First-10 promotional slots have already been allocated.` };
  }
  let nextSlot = 1;
  while (usedSlots.has(nextSlot) && nextSlot <= maxSlots) nextSlot++;
  if (nextSlot > maxSlots) {
    return { claimed: false, reason: `All ${maxSlots} First-10 promotional slots have already been allocated.` };
  }
  const id = `promo_slot_${nextSlot}_${Date.now()}`;
  const inserted = await sql.query(
    `INSERT INTO promotional_allocations (id, slot_number, user_id, user_email, artist_name, plan_id, status, approved_by, expires_at, notes)
     SELECT $1, $2, $3, $4, $5, 'promo-first-10-monthly', 'ACTIVE', $6, $7, $8
     WHERE (SELECT COUNT(*) FROM promotional_allocations WHERE status != 'REVOKED') < $9
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [id, nextSlot, params.userId, params.userEmail, params.artistName, params.approvedBy, expiresAt, params.notes || null, maxSlots]
  );
  if (inserted.rows.length === 0) {
    return { claimed: false, reason: "Promotional slot conflict or limit reached." };
  }
  const r = inserted.rows[0];
  return {
    claimed: true,
    allocation: {
      id: r.id,
      slotNumber: Number(r.slot_number),
      userId: r.user_id,
      userEmail: r.user_email,
      artistName: r.artist_name,
      planId: r.plan_id,
      status: r.status,
      approvedBy: r.approved_by,
      grantedAt: new Date(r.granted_at).toISOString(),
      expiresAt: new Date(r.expires_at).toISOString(),
      notes: r.notes || void 0
    }
  };
}
__name(dbClaimFirst10PromoSlot, "dbClaimFirst10PromoSlot");
async function dbRevokePromoSlot(sql, userId, revokedBy, reason) {
  const res = await sql.query(
    `UPDATE promotional_allocations
     SET status = 'REVOKED', revoked_at = NOW(), revoked_by = $2, notes = COALESCE($3, notes)
     WHERE user_id = $1
     RETURNING *`,
    [userId, revokedBy, reason]
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    slotNumber: Number(r.slot_number),
    userId: r.user_id,
    userEmail: r.user_email,
    artistName: r.artist_name,
    planId: r.plan_id,
    status: r.status,
    approvedBy: r.approved_by,
    grantedAt: new Date(r.granted_at).toISOString(),
    expiresAt: new Date(r.expires_at).toISOString(),
    revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : void 0,
    revokedBy: r.revoked_by || void 0,
    notes: r.notes || void 0
  };
}
__name(dbRevokePromoSlot, "dbRevokePromoSlot");
async function dbSaveApprovalRequest(sql, req) {
  await sql.query(
    `INSERT INTO admin_approval_requests (
       id, type, entity_type, entity_id, target_user_id, target_user_email,
       title, description, payload, ai_summary, risk_level, requested_by, status,
       decided_by, decision_reason, created_at, decided_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       decided_by = EXCLUDED.decided_by,
       decision_reason = EXCLUDED.decision_reason,
       decided_at = EXCLUDED.decided_at`,
    [
      req.id,
      req.type,
      req.entityType,
      req.entityId,
      req.targetUserId || null,
      req.targetUserEmail || null,
      req.title,
      req.description,
      JSON.stringify(req.payload || {}),
      req.aiSummary || null,
      req.riskLevel || "MEDIUM",
      req.requestedBy,
      req.status || "PENDING",
      req.decidedBy || null,
      req.decisionReason || null,
      req.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
      req.decidedAt || null
    ]
  );
}
__name(dbSaveApprovalRequest, "dbSaveApprovalRequest");
async function dbListApprovalRequests(sql, status) {
  const res = status ? await sql.query(`SELECT * FROM admin_approval_requests WHERE status = $1 ORDER BY created_at DESC LIMIT 200`, [status]) : await sql.query(`SELECT * FROM admin_approval_requests ORDER BY created_at DESC LIMIT 200`);
  return res.rows.map((r) => ({
    id: r.id,
    type: r.type,
    entityType: r.entity_type,
    entityId: r.entity_id,
    targetUserId: r.target_user_id || void 0,
    targetUserEmail: r.target_user_email || void 0,
    title: r.title,
    description: r.description,
    payload: r.payload || {},
    aiSummary: r.ai_summary || void 0,
    riskLevel: r.risk_level || "MEDIUM",
    requestedBy: r.requested_by,
    status: r.status,
    decidedBy: r.decided_by || void 0,
    decisionReason: r.decision_reason || void 0,
    createdAt: new Date(r.created_at).toISOString(),
    decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : void 0
  }));
}
__name(dbListApprovalRequests, "dbListApprovalRequests");
async function dbGetApprovalRequestById(sql, id) {
  const res = await sql.query(`SELECT * FROM admin_approval_requests WHERE id = $1 LIMIT 1`, [id]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    type: r.type,
    entityType: r.entity_type,
    entityId: r.entity_id,
    targetUserId: r.target_user_id || void 0,
    targetUserEmail: r.target_user_email || void 0,
    title: r.title,
    description: r.description,
    payload: r.payload || {},
    aiSummary: r.ai_summary || void 0,
    riskLevel: r.risk_level || "MEDIUM",
    requestedBy: r.requested_by,
    status: r.status,
    decidedBy: r.decided_by || void 0,
    decisionReason: r.decision_reason || void 0,
    createdAt: new Date(r.created_at).toISOString(),
    decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : void 0
  };
}
__name(dbGetApprovalRequestById, "dbGetApprovalRequestById");
async function dbLogAiUsage(sql, entry) {
  const id = `aiu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await sql.query(
    `INSERT INTO ai_usage_logs (id, feature, model, prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd, actor_email, entity_id, success)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      id,
      entry.feature,
      entry.model,
      entry.promptTokens || 0,
      entry.completionTokens || 0,
      entry.totalTokens || 0,
      entry.estimatedCostUsd || 0,
      entry.actorEmail || null,
      entry.entityId || null,
      entry.success
    ]
  );
}
__name(dbLogAiUsage, "dbLogAiUsage");
async function dbGetAiUsageStats(sql) {
  const res = await sql.query(`SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT 500`);
  const logs = res.rows.map((r) => ({
    id: r.id,
    feature: r.feature,
    model: r.model,
    promptTokens: Number(r.prompt_tokens || 0),
    completionTokens: Number(r.completion_tokens || 0),
    totalTokens: Number(r.total_tokens || 0),
    estimatedCostUsd: Number(r.estimated_cost_usd || 0),
    actorEmail: r.actor_email || void 0,
    entityId: r.entity_id || void 0,
    success: Boolean(r.success),
    createdAt: new Date(r.created_at).toISOString()
  }));
  const monthPrefix = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
  const monthly = logs.filter((l) => l.createdAt.startsWith(monthPrefix));
  const totalRequests = logs.length;
  const successful = logs.filter((l) => l.success).length;
  const totalTokens = logs.reduce((s, l) => s + l.totalTokens, 0);
  const estimatedMonthlyCostUsd = monthly.reduce((s, l) => s + l.estimatedCostUsd, 0);
  return {
    totalRequests,
    monthlyRequests: monthly.length,
    successRate: totalRequests > 0 ? Math.round(successful / totalRequests * 1e3) / 10 : 100,
    totalTokens,
    estimatedMonthlyCostUsd: Math.round(estimatedMonthlyCostUsd * 1e4) / 1e4,
    logs: logs.slice(0, 50)
  };
}
__name(dbGetAiUsageStats, "dbGetAiUsageStats");
async function dbGetAiSettings(sql) {
  const res = await sql.query(`SELECT value FROM ai_service_settings WHERE key = 'default' LIMIT 1`);
  return { ...DEFAULT_AI_SETTINGS, ...res.rows[0]?.value || {} };
}
__name(dbGetAiSettings, "dbGetAiSettings");
async function dbSaveAiSettings(sql, settings) {
  await sql.query(
    `INSERT INTO ai_service_settings (key, value, updated_at) VALUES ('default', $1::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [JSON.stringify(settings)]
  );
}
__name(dbSaveAiSettings, "dbSaveAiSettings");
async function dbSaveAiJob(sql, job) {
  await sql.query(
    `INSERT INTO ai_review_jobs (id, release_id, user_id, status, trigger_type, attempts, max_attempts, last_error, created_at, started_at, completed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       attempts = EXCLUDED.attempts,
       last_error = EXCLUDED.last_error,
       started_at = EXCLUDED.started_at,
       completed_at = EXCLUDED.completed_at`,
    [
      job.id,
      job.releaseId,
      job.userId,
      job.status,
      job.triggerType || "initial",
      job.attempts,
      job.maxAttempts,
      job.lastError || null,
      job.createdAt,
      job.startedAt || null,
      job.completedAt || null
    ]
  );
}
__name(dbSaveAiJob, "dbSaveAiJob");
async function dbListAiJobs(sql, limit = 100) {
  const res = await sql.query(`SELECT * FROM ai_review_jobs ORDER BY created_at DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    status: r.status,
    triggerType: r.trigger_type,
    attempts: Number(r.attempts || 0),
    maxAttempts: Number(r.max_attempts || 3),
    lastError: r.last_error || void 0,
    createdAt: new Date(r.created_at).toISOString(),
    startedAt: r.started_at ? new Date(r.started_at).toISOString() : void 0,
    completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : void 0
  }));
}
__name(dbListAiJobs, "dbListAiJobs");
async function dbSaveAiResult(sql, resObj) {
  await sql.query(
    `INSERT INTO ai_review_results (
       id, job_id, release_id, user_id, decision, risk_score, summary, findings,
       copyright_status, metadata_score, audio_compliance_score, artwork_compliance_score,
       recommended_action, model_used, raw_ai_output, created_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,$15::jsonb,$16)
     ON CONFLICT (id) DO NOTHING`,
    [
      resObj.id,
      resObj.jobId,
      resObj.releaseId,
      resObj.userId,
      resObj.decision,
      resObj.riskScore,
      resObj.summary,
      JSON.stringify(resObj.findings || []),
      resObj.copyrightStatus,
      resObj.metadataScore,
      resObj.audioComplianceScore,
      resObj.artworkComplianceScore,
      resObj.recommendedAction,
      resObj.modelUsed,
      resObj.rawAiOutput ? JSON.stringify(resObj.rawAiOutput) : null,
      resObj.createdAt
    ]
  );
}
__name(dbSaveAiResult, "dbSaveAiResult");
async function dbGetLatestAiResult(sql, releaseId) {
  const res = await sql.query(`SELECT * FROM ai_review_results WHERE release_id = $1 ORDER BY created_at DESC LIMIT 1`, [releaseId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    jobId: r.job_id,
    releaseId: r.release_id,
    userId: r.user_id,
    decision: r.decision,
    riskScore: Number(r.risk_score || 0),
    summary: r.summary,
    findings: r.findings || [],
    copyrightStatus: r.copyright_status,
    metadataScore: Number(r.metadata_score || 0),
    audioComplianceScore: Number(r.audio_compliance_score || 0),
    artworkComplianceScore: Number(r.artwork_compliance_score || 0),
    recommendedAction: r.recommended_action,
    modelUsed: r.model_used,
    rawAiOutput: r.raw_ai_output || void 0,
    createdAt: new Date(r.created_at).toISOString()
  };
}
__name(dbGetLatestAiResult, "dbGetLatestAiResult");
async function dbListAiResults(sql, limit = 150) {
  const res = await sql.query(`SELECT * FROM ai_review_results ORDER BY created_at DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    jobId: r.job_id,
    releaseId: r.release_id,
    userId: r.user_id,
    decision: r.decision,
    riskScore: Number(r.risk_score || 0),
    summary: r.summary,
    findings: r.findings || [],
    copyrightStatus: r.copyright_status,
    metadataScore: Number(r.metadata_score || 0),
    audioComplianceScore: Number(r.audio_compliance_score || 0),
    artworkComplianceScore: Number(r.artwork_compliance_score || 0),
    recommendedAction: r.recommended_action,
    modelUsed: r.model_used,
    rawAiOutput: r.raw_ai_output || void 0,
    createdAt: new Date(r.created_at).toISOString()
  }));
}
__name(dbListAiResults, "dbListAiResults");
async function dbSaveComplianceReport(sql, report) {
  await sql.query(
    `INSERT INTO release_compliance_reports (
       id, release_id, user_id, report_version, overall_status,
       metadata_audit, audio_audit, artwork_audit, duplicate_audit, copyright_audit, generated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11)`,
    [
      report.id,
      report.releaseId,
      report.userId,
      report.reportVersion || 1,
      report.overallStatus,
      JSON.stringify(report.metadataAudit || {}),
      JSON.stringify(report.audioAudit || {}),
      JSON.stringify(report.artworkAudit || {}),
      JSON.stringify(report.duplicateAudit || {}),
      JSON.stringify(report.copyrightAudit || {}),
      report.generatedAt || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
}
__name(dbSaveComplianceReport, "dbSaveComplianceReport");
async function dbGetLatestComplianceReport(sql, releaseId) {
  const res = await sql.query(`SELECT * FROM release_compliance_reports WHERE release_id = $1 ORDER BY generated_at DESC LIMIT 1`, [releaseId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    reportVersion: Number(r.report_version || 1),
    overallStatus: r.overall_status,
    metadataAudit: r.metadata_audit,
    audioAudit: r.audio_audit,
    artworkAudit: r.artwork_audit,
    duplicateAudit: r.duplicate_audit,
    copyrightAudit: r.copyright_audit,
    generatedAt: new Date(r.generated_at).toISOString()
  };
}
__name(dbGetLatestComplianceReport, "dbGetLatestComplianceReport");
async function dbSaveReviewHistory(sql, entry) {
  await sql.query(
    `INSERT INTO release_review_history (id, release_id, user_id, actor_type, actor_email, previous_status, new_status, action, reason, details, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)`,
    [
      entry.id,
      entry.releaseId,
      entry.userId,
      entry.actorType,
      entry.actorEmail,
      entry.previousStatus || null,
      entry.newStatus,
      entry.action,
      entry.reason || null,
      entry.details ? JSON.stringify(entry.details) : null,
      entry.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
}
__name(dbSaveReviewHistory, "dbSaveReviewHistory");
async function dbListReviewHistory(sql, releaseId) {
  const res = await sql.query(`SELECT * FROM release_review_history WHERE release_id = $1 ORDER BY created_at DESC`, [releaseId]);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    actorType: r.actor_type,
    actorEmail: r.actor_email,
    previousStatus: r.previous_status || void 0,
    newStatus: r.new_status,
    action: r.action,
    reason: r.reason || void 0,
    details: r.details || void 0,
    createdAt: new Date(r.created_at).toISOString()
  }));
}
__name(dbListReviewHistory, "dbListReviewHistory");
async function dbSaveAiAuditLog(sql, log) {
  await sql.query(
    `INSERT INTO ai_audit_logs (id, release_id, job_id, actor, event_type, message, metadata, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)`,
    [
      log.id,
      log.releaseId || null,
      log.jobId || null,
      log.actor,
      log.eventType,
      log.message,
      log.metadata ? JSON.stringify(log.metadata) : null,
      log.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
}
__name(dbSaveAiAuditLog, "dbSaveAiAuditLog");
async function dbListAiAuditLogs(sql, limit = 150) {
  const res = await sql.query(`SELECT * FROM ai_audit_logs ORDER BY created_at DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id || void 0,
    jobId: r.job_id || void 0,
    actor: r.actor,
    eventType: r.event_type,
    message: r.message,
    metadata: r.metadata || void 0,
    createdAt: new Date(r.created_at).toISOString()
  }));
}
__name(dbListAiAuditLogs, "dbListAiAuditLogs");
async function dbSaveAppeal(sql, appeal) {
  await sql.query(
    `INSERT INTO release_appeals (id, release_id, user_id, reason, explanation, evidence_urls, status, admin_response, reviewed_by, created_at, reviewed_at)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       admin_response = EXCLUDED.admin_response,
       reviewed_by = EXCLUDED.reviewed_by,
       reviewed_at = EXCLUDED.reviewed_at`,
    [
      appeal.id,
      appeal.releaseId,
      appeal.userId,
      appeal.reason,
      appeal.explanation,
      JSON.stringify(appeal.evidenceUrls || []),
      appeal.status || "pending",
      appeal.adminResponse || null,
      appeal.reviewedBy || null,
      appeal.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
      appeal.reviewedAt || null
    ]
  );
}
__name(dbSaveAppeal, "dbSaveAppeal");
async function dbListAppeals(sql, filter) {
  if (filter?.userId) {
    const res2 = await sql.query(`SELECT * FROM release_appeals WHERE user_id = $1 ORDER BY created_at DESC`, [filter.userId]);
    return res2.rows.map((r) => ({
      id: r.id,
      releaseId: r.release_id,
      userId: r.user_id,
      reason: r.reason,
      explanation: r.explanation,
      evidenceUrls: r.evidence_urls || [],
      status: r.status,
      adminResponse: r.admin_response || void 0,
      reviewedBy: r.reviewed_by || void 0,
      createdAt: new Date(r.created_at).toISOString(),
      reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : void 0
    }));
  }
  const res = filter?.status ? await sql.query(`SELECT * FROM release_appeals WHERE status = $1 ORDER BY created_at DESC LIMIT 200`, [filter.status]) : await sql.query(`SELECT * FROM release_appeals ORDER BY created_at DESC LIMIT 200`);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    reason: r.reason,
    explanation: r.explanation,
    evidenceUrls: r.evidence_urls || [],
    status: r.status,
    adminResponse: r.admin_response || void 0,
    reviewedBy: r.reviewed_by || void 0,
    createdAt: new Date(r.created_at).toISOString(),
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : void 0
  }));
}
__name(dbListAppeals, "dbListAppeals");
async function dbSaveAudioFingerprint(sql, fp) {
  await sql.query(
    `INSERT INTO audio_fingerprints (id, release_id, track_number, track_title, user_id, duration_seconds, fingerprint, fingerprint_hash, acoustid_lookup_id, file_size_bytes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      fp.id,
      fp.releaseId,
      fp.trackNumber,
      fp.trackTitle,
      fp.userId,
      fp.durationSeconds || 0,
      fp.fingerprint,
      fp.fingerprintHash,
      fp.acoustidLookupId || null,
      fp.fileSizeBytes || null
    ]
  );
}
__name(dbSaveAudioFingerprint, "dbSaveAudioFingerprint");
async function dbListAudioFingerprints(sql, releaseId) {
  const res = releaseId ? await sql.query(`SELECT * FROM audio_fingerprints WHERE release_id = $1 ORDER BY track_number ASC`, [releaseId]) : await sql.query(`SELECT * FROM audio_fingerprints ORDER BY created_at DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    trackNumber: Number(r.track_number),
    trackTitle: r.track_title,
    userId: r.user_id,
    durationSeconds: Number(r.duration_seconds || 0),
    fingerprint: r.fingerprint,
    fingerprintHash: r.fingerprint_hash,
    acoustidLookupId: r.acoustid_lookup_id || void 0,
    fileSizeBytes: r.file_size_bytes ? Number(r.file_size_bytes) : void 0,
    createdAt: new Date(r.created_at).toISOString()
  }));
}
__name(dbListAudioFingerprints, "dbListAudioFingerprints");
async function dbSaveAcoustIdMatch(sql, m) {
  await sql.query(
    `INSERT INTO acoustid_matches (id, release_id, track_number, fingerprint_id, acoustid_score, acoustid_id, matched_title, matched_artist, matched_recording_mbid, matched_release_group, is_duplicate_internal, matched_internal_release_id, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      m.id,
      m.releaseId,
      m.trackNumber,
      m.fingerprintId,
      m.acoustidScore || 0,
      m.acoustidId || null,
      m.matchedTitle || null,
      m.matchedArtist || null,
      m.matchedRecordingMbid || null,
      m.matchedReleaseGroup || null,
      Boolean(m.isDuplicateInternal),
      m.matchedInternalReleaseId || null,
      m.status || "clear"
    ]
  );
}
__name(dbSaveAcoustIdMatch, "dbSaveAcoustIdMatch");

// src/middleware/corsAndSecurity.ts
function isOriginAllowed(origin, env) {
  if (!origin) return true;
  const cleanOrigin = origin.trim().replace(/\/+$/, "");
  const configuredOrigins = [
    env.FRONTEND_URL,
    env.APP_URL,
    "https://rudraatmamusicdistribution.online",
    "https://www.rudraatmamusicdistribution.online"
  ].filter((o) => Boolean(o && o.trim())).map((o) => o.trim().replace(/\/+$/, ""));
  if (configuredOrigins.includes(cleanOrigin)) {
    return true;
  }
  if (env.NODE_ENV !== "production") {
    if (cleanOrigin.startsWith("http://localhost:") || cleanOrigin.startsWith("http://127.0.0.1:") || /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(cleanOrigin) || cleanOrigin === "https://aistudio.google.com") {
      return true;
    }
  }
  return false;
}
__name(isOriginAllowed, "isOriginAllowed");
var corsAndSecurityHeaders = /* @__PURE__ */ __name(async (c, next) => {
  const origin = c.req.header("Origin");
  const allowed = isOriginAllowed(origin, c.env);
  if (origin && !allowed) {
    return c.json({ error: `CORS policy blocked origin: ${origin}` }, 403);
  }
  if (c.req.method === "OPTIONS") {
    const resHeaders = {
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, Accept, Origin",
      "Access-Control-Expose-Headers": "Content-Disposition, X-RateLimit-Limit, X-RateLimit-Remaining",
      "Access-Control-Max-Age": "86400",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      Vary: "Origin"
    };
    if (origin && allowed) {
      resHeaders["Access-Control-Allow-Origin"] = origin;
      resHeaders["Access-Control-Allow-Credentials"] = "true";
    }
    return c.body(null, 204, resHeaders);
  }
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  if (origin && allowed) {
    c.header("Access-Control-Allow-Origin", origin);
    c.header("Access-Control-Allow-Credentials", "true");
    c.header("Access-Control-Expose-Headers", "Content-Disposition, X-RateLimit-Limit, X-RateLimit-Remaining");
    c.header("Vary", "Origin");
  }
  const path = c.req.path;
  if (path === "/health" || path.startsWith("/api/health") || path.startsWith("/api/auth") || path.startsWith("/api/profile") || path.startsWith("/api/artist-profile") || path.startsWith("/api/dashboard") || path.startsWith("/api/admin") || path.startsWith("/api/super-admin") || path.startsWith("/api/notifications") || path.startsWith("/api/youtube") || path.startsWith("/api/drive") || path.startsWith("/api/sheets") || path.startsWith("/api/gmail")) {
    c.header("Cache-Control", "no-store, no-cache, must-revalidate, private");
    c.header("Pragma", "no-cache");
    c.header("Expires", "0");
  }
}, "corsAndSecurityHeaders");
function getClientIp(req) {
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";
}
__name(getClientIp, "getClientIp");
var authIpRateLimiter = /* @__PURE__ */ __name(async (c, next) => {
  const ip = getClientIp(c.req.raw);
  const sql = c.get("sql");
  const check = await dbCheckIpRateLimit(sql, `ip_auth:${ip}`, 15 * 60 * 1e3, 25);
  c.header("X-RateLimit-Limit", "25");
  c.header("X-RateLimit-Remaining", String(check.remaining));
  if (!check.allowed) {
    return c.json(
      { error: "Too many authentication requests from this IP. Please wait 15 minutes and try again." },
      429
    );
  }
  await next();
}, "authIpRateLimiter");

// src/lib/storage.ts
function getStorageProviderName(env) {
  if (env.MEDIA_BUCKET) return "r2";
  if (env.S3_BUCKET?.trim() && env.S3_ACCESS_KEY_ID?.trim() && env.S3_SECRET_ACCESS_KEY?.trim()) return "s3";
  return "postgres";
}
__name(getStorageProviderName, "getStorageProviderName");
function getFileExtension(name, category) {
  const idx = name.lastIndexOf(".");
  if (idx >= 0) {
    const ext = name.slice(idx).toLowerCase();
    if (/^\.[a-z0-9]{1,8}$/.test(ext)) return ext;
  }
  return category === "audio" ? ".wav" : category === "lyrics" ? ".txt" : ".jpg";
}
__name(getFileExtension, "getFileExtension");
function validateImageMagicBytes(bytes, ext) {
  if (bytes.length < 12) return false;
  if (ext === ".jpg" || ext === ".jpeg") {
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  }
  if (ext === ".png") {
    return bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  }
  if (ext === ".webp") {
    return bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80;
  }
  return false;
}
__name(validateImageMagicBytes, "validateImageMagicBytes");
async function signAwsS3Request(params) {
  const urlObj = new URL(params.endpointUrl);
  const now = /* @__PURE__ */ new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = await sha256Hex(params.payloadBytes || new Uint8Array(0));
  const headersToSign = {
    host: urlObj.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate
  };
  if (params.contentType) {
    headersToSign["content-type"] = params.contentType;
  }
  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}
`).join("");
  const signedHeaders = sortedKeys.join(";");
  const canonicalUri = urlObj.pathname.split("/").map((seg) => encodeURIComponent(decodeURIComponent(seg))).join("/");
  const canonicalRequest = [
    params.method,
    canonicalUri || "/",
    urlObj.search ? urlObj.search.slice(1) : "",
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join("\n");
  const credentialScope = `${dateStamp}/${params.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, await sha256Hex(canonicalRequest)].join("\n");
  const kDate = await hmacSha256Raw(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = await hmacSha256Raw(kDate, params.region);
  const kService = await hmacSha256Raw(kRegion, "s3");
  const kSigning = await hmacSha256Raw(kService, "aws4_request");
  const signature = toHex(await hmacSha256Raw(kSigning, stringToSign));
  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const outHeaders = {
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
    Authorization: authorization
  };
  if (params.contentType) outHeaders["Content-Type"] = params.contentType;
  return { url: urlObj.toString(), headers: outHeaders };
}
__name(signAwsS3Request, "signAwsS3Request");
function buildS3ObjectUrl(env, storageKey) {
  const bucket = env.S3_BUCKET.trim();
  const region = (env.S3_REGION || "auto").trim();
  const endpoint = env.S3_ENDPOINT?.trim()?.replace(/\/+$/, "");
  const cleanKey = storageKey.replace(/^\/+/, "");
  if (endpoint) {
    return `${endpoint}/${bucket}/${cleanKey}`;
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${cleanKey}`;
}
__name(buildS3ObjectUrl, "buildS3ObjectUrl");
async function saveUploadedMedia(env, sql, params, fetcher = fetch) {
  const { userId, category, originalName, mimeType, bytes } = params;
  const ext = getFileExtension(originalName, category);
  const fileId = `${category}-${Date.now()}-${randomHex(6)}`;
  const storageKey = `${category}/${fileId}${ext}`;
  const buildPublicOrProtectedUrl = /* @__PURE__ */ __name((provider) => {
    if (category === "kyc") return `/api/super-admin/kyc/document/${fileId}`;
    if (category === "evidence") return `/api/ai/evidence/${fileId}`;
    if (provider === "s3" && env.S3_PUBLIC_URL?.trim()) {
      return `${env.S3_PUBLIC_URL.trim().replace(/\/+$/, "")}/${storageKey}`;
    }
    return `/api/media/${fileId}`;
  }, "buildPublicOrProtectedUrl");
  if (env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.put(storageKey, bytes, {
      httpMetadata: { contentType: mimeType }
    });
    await dbInsertUploadedFile(sql, {
      id: fileId,
      userId,
      category,
      originalName,
      mimeType,
      sizeBytes: bytes.byteLength,
      storageProvider: "r2",
      storageKey,
      fileBytes: null
    });
    return {
      id: fileId,
      fileUrl: buildPublicOrProtectedUrl("r2"),
      fileName: originalName,
      size: bytes.byteLength,
      mimeType,
      storageProvider: "r2"
    };
  }
  if (env.S3_BUCKET?.trim() && env.S3_ACCESS_KEY_ID?.trim() && env.S3_SECRET_ACCESS_KEY?.trim()) {
    const signed = await signAwsS3Request({
      method: "PUT",
      endpointUrl: buildS3ObjectUrl(env, storageKey),
      region: (env.S3_REGION || "auto").trim(),
      accessKeyId: env.S3_ACCESS_KEY_ID.trim(),
      secretAccessKey: env.S3_SECRET_ACCESS_KEY.trim(),
      payloadBytes: bytes,
      contentType: mimeType
    });
    const putRes = await fetcher(signed.url, {
      method: "PUT",
      headers: signed.headers,
      body: bytes
    });
    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => "");
      throw new Error(`Object storage upload failed (${putRes.status}): ${errText.slice(0, 120)}`);
    }
    await dbInsertUploadedFile(sql, {
      id: fileId,
      userId,
      category,
      originalName,
      mimeType,
      sizeBytes: bytes.byteLength,
      storageProvider: "s3",
      storageKey,
      fileBytes: null
    });
    return {
      id: fileId,
      fileUrl: buildPublicOrProtectedUrl("s3"),
      fileName: originalName,
      size: bytes.byteLength,
      mimeType,
      storageProvider: "s3"
    };
  }
  if (bytes.byteLength > 25 * 1024 * 1024) {
    throw new Error(
      "File exceeds 25MB PostgreSQL inline blob threshold. Please configure R2 (MEDIA_BUCKET), external S3, or upload via Google Drive."
    );
  }
  await dbInsertUploadedFile(sql, {
    id: fileId,
    userId,
    category,
    originalName,
    mimeType,
    sizeBytes: bytes.byteLength,
    storageProvider: "postgres",
    storageKey,
    fileBytes: bytes
  });
  return {
    id: fileId,
    fileUrl: buildPublicOrProtectedUrl("postgres"),
    fileName: originalName,
    size: bytes.byteLength,
    mimeType,
    storageProvider: "postgres"
  };
}
__name(saveUploadedMedia, "saveUploadedMedia");
async function getStoredMedia(env, sql, fileId, fetcher = fetch) {
  const row = await dbGetUploadedFile(sql, fileId);
  if (!row) return null;
  if (row.storageProvider === "r2" && env.MEDIA_BUCKET) {
    const obj = await env.MEDIA_BUCKET.get(row.storageKey);
    if (!obj) return null;
    return {
      userId: row.userId,
      bytes: new Uint8Array(await obj.arrayBuffer()),
      mimeType: row.mimeType,
      originalName: row.originalName,
      category: row.category
    };
  }
  if (row.storageProvider === "s3" && env.S3_BUCKET?.trim() && env.S3_ACCESS_KEY_ID?.trim() && env.S3_SECRET_ACCESS_KEY?.trim()) {
    const signed = await signAwsS3Request({
      method: "GET",
      endpointUrl: buildS3ObjectUrl(env, row.storageKey),
      region: (env.S3_REGION || "auto").trim(),
      accessKeyId: env.S3_ACCESS_KEY_ID.trim(),
      secretAccessKey: env.S3_SECRET_ACCESS_KEY.trim()
    });
    const getRes = await fetcher(signed.url, { method: "GET", headers: signed.headers });
    if (!getRes.ok) return null;
    return {
      userId: row.userId,
      bytes: new Uint8Array(await getRes.arrayBuffer()),
      mimeType: row.mimeType,
      originalName: row.originalName,
      category: row.category
    };
  }
  if (row.fileBytes && row.fileBytes.byteLength > 0) {
    return {
      userId: row.userId,
      bytes: row.fileBytes,
      mimeType: row.mimeType,
      originalName: row.originalName,
      category: row.category
    };
  }
  return null;
}
__name(getStoredMedia, "getStoredMedia");

// src/lib/requestBody.ts
async function parseJsonBody(c) {
  try {
    const body = await c.req.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}
__name(parseJsonBody, "parseJsonBody");

// src/routes/health.ts
var healthRoutes = new Hono3();
async function runDatabaseHealthCheck(c) {
  const dbUrl = resolveDatabaseUrl(c.env);
  if (!dbUrl && c.env.NODE_ENV === "production") {
    return { ok: false, latencyMs: 0 };
  }
  const start = Date.now();
  try {
    const sql = c.get("sql");
    await sql.query("SELECT 1");
    return { ok: true, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: Date.now() - start };
  }
}
__name(runDatabaseHealthCheck, "runDatabaseHealthCheck");
healthRoutes.get("/health", async (c) => {
  const check = await runDatabaseHealthCheck(c);
  if (!check.ok) {
    return c.json(
      {
        status: "error",
        service: "rudraatma-api",
        database: "disconnected"
      },
      503
    );
  }
  return c.json({
    status: "ok",
    service: "rudraatma-api",
    database: "connected"
  });
});
healthRoutes.get("/api/health", async (c) => {
  const check = await runDatabaseHealthCheck(c);
  if (!check.ok) {
    return c.json(
      {
        status: "error",
        service: "rudraatma-api",
        runtime: "cloudflare-workers",
        environment: c.env.NODE_ENV || "production",
        database: "disconnected",
        storage: getStorageProviderName(c.env),
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      },
      503
    );
  }
  return c.json({
    status: "ok",
    service: "rudraatma-api",
    runtime: "cloudflare-workers",
    environment: c.env.NODE_ENV || "production",
    database: "connected",
    dbLatencyMs: check.latencyMs,
    storage: getStorageProviderName(c.env),
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
});
healthRoutes.get("/api/plans", async (c) => {
  const sql = c.get("sql");
  const overrides = await dbGetPlatformSetting(sql, "plan_catalog_overrides");
  const catalog = buildPlanCatalog(overrides || void 0);
  return c.json({
    plans: Object.values(catalog).filter((p) => p.id !== "promo-first-10-monthly")
  });
});
healthRoutes.get("/api/public/platform-status", async (c) => {
  const sql = c.get("sql");
  const [settings, promotions] = await Promise.all([dbGetPlatformSettings(sql), dbListPromotions(sql)]);
  const occupiedSlots = promotions.filter((p) => p.status !== "REVOKED").length;
  const maxSlots = settings.first10PromoLimit || 10;
  return c.json({
    maintenanceMode: settings.maintenanceMode,
    newRegistrationsEnabled: settings.newRegistrationsEnabled,
    newReleaseSubmissionsEnabled: settings.newReleaseSubmissionsEnabled,
    announcementEnabled: settings.announcementEnabled,
    announcementBanner: settings.announcementBanner,
    first10Promo: {
      enabled: Boolean(settings.first10PromoEnabled),
      maxSlots,
      claimedSlots: occupiedSlots,
      remainingSlots: Math.max(0, maxSlots - occupiedSlots),
      bannerText: settings.promoBannerText
    }
  });
});
healthRoutes.post("/api/contact", async (c) => {
  const body = await parseJsonBody(c);
  const { name, email, subject, message } = body;
  if (!name || !email || !subject || !message) {
    return c.json({ error: "All fields are required." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: "Please enter a valid email address." }, 400);
  }
  const sql = c.get("sql");
  const existing = await dbGetPlatformSetting(sql, "contact_submissions") || [];
  existing.unshift({
    id: "cnt_" + Date.now(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    subject: subject.trim(),
    message: message.trim(),
    date: (/* @__PURE__ */ new Date()).toISOString()
  });
  await dbSavePlatformSetting(sql, "contact_submissions", existing.slice(0, 500));
  return c.json({
    success: true,
    ticketNumber: `RAD-${Date.now().toString().slice(-6)}`,
    message: "Thank you for contacting Rudraatma Music. Our artist relations desk will review your inquiry and respond within 24 to 48 business hours."
  });
});
healthRoutes.post("/api/feedback", async (c) => {
  const body = await parseJsonBody(c);
  const { name, email, role, feedback, rating } = body;
  if (!name || !feedback) {
    return c.json({ error: "Name and feedback description are required." }, 400);
  }
  const sql = c.get("sql");
  const existing = await dbGetPlatformSetting(sql, "artist_feedbacks") || [];
  existing.unshift({
    id: "fdb_" + Date.now(),
    name: name.trim(),
    email: (email || "").trim(),
    role: role || "Independent Artist",
    feedback: feedback.trim(),
    rating: Number(rating) || 5,
    date: (/* @__PURE__ */ new Date()).toISOString()
  });
  await dbSavePlatformSetting(sql, "artist_feedbacks", existing.slice(0, 500));
  return c.json({
    success: true,
    message: "Thank you for your feedback! The Rudraatma Music team directly reviews all suggestions to enhance our artist tools."
  });
});

// src/lib/email.ts
var OFFICIAL_SENDER_NAME = "Rudraatma Music";
var OFFICIAL_COMPANY_EMAIL = "rudraatmamusic@gmail.com";
var OFFICIAL_SUPPORT_EMAIL = "support@rudraatmamusic.com";
var OTP_EMAIL_SUBJECT = "Your Rudraatma Music Verification Code";
var OTP_EXPIRY_MINUTES = 10;
var DEFAULT_APPS_SCRIPT_TIMEOUT_MS = 15e3;
function stripOuterQuotes(value) {
  return String(value || "").trim().replace(/^(['"])([\s\S]*)\1$/, "$2").trim();
}
__name(stripOuterQuotes, "stripOuterQuotes");
function redactSensitiveText(text, url, secret) {
  let sanitized = text || "";
  if (secret) sanitized = sanitized.split(secret).join("[REDACTED]");
  if (url) {
    sanitized = sanitized.split(url).join("[REDACTED_SCRIPT_URL]");
    try {
      const parsed = new URL(url);
      if (parsed.pathname && parsed.pathname !== "/") {
        sanitized = sanitized.split(parsed.pathname).join("[REDACTED_PATH]");
      }
      if (parsed.host) {
        sanitized = sanitized.split(parsed.host).join("[REDACTED_HOST]");
      }
    } catch {
    }
  }
  return sanitized;
}
__name(redactSensitiveText, "redactSensitiveText");
function resolveAppsScriptEmailConfig(env) {
  const warnings = [];
  const missingVars = [];
  const rawUrl = stripOuterQuotes(env.GOOGLE_SCRIPT_URL);
  const secret = stripOuterQuotes(env.GOOGLE_SCRIPT_SECRET);
  let validHttpsUrl = false;
  let normalizedUrl = "";
  if (!rawUrl) {
    missingVars.push("GOOGLE_SCRIPT_URL");
  } else {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "https:") {
        validHttpsUrl = true;
        normalizedUrl = parsed.toString();
      } else {
        warnings.push("GOOGLE_SCRIPT_URL must use the HTTPS protocol.");
        missingVars.push("GOOGLE_SCRIPT_URL (valid https:// URL)");
      }
    } catch {
      warnings.push("GOOGLE_SCRIPT_URL is not a valid URL.");
      missingVars.push("GOOGLE_SCRIPT_URL (valid https:// URL)");
    }
  }
  if (!secret) missingVars.push("GOOGLE_SCRIPT_SECRET");
  const configured = Boolean(validHttpsUrl && normalizedUrl && secret);
  return {
    configured,
    provider: configured ? "google-apps-script" : "unconfigured",
    transport: "https-post",
    urlConfigured: Boolean(rawUrl),
    validHttpsUrl,
    secretConfigured: Boolean(secret),
    url: normalizedUrl,
    secret,
    senderEmail: OFFICIAL_COMPANY_EMAIL,
    replyTo: OFFICIAL_COMPANY_EMAIL,
    timeoutMs: DEFAULT_APPS_SCRIPT_TIMEOUT_MS,
    missingVars,
    warnings
  };
}
__name(resolveAppsScriptEmailConfig, "resolveAppsScriptEmailConfig");
function getSafeEmailDiagnostics(env) {
  const resolved = resolveAppsScriptEmailConfig(env);
  return {
    configured: resolved.configured,
    provider: resolved.provider,
    transport: resolved.transport,
    urlConfigured: resolved.urlConfigured,
    validHttpsUrl: resolved.validHttpsUrl,
    secretConfigured: resolved.secretConfigured,
    senderEmail: resolved.senderEmail,
    replyTo: resolved.replyTo,
    timeoutMs: resolved.timeoutMs,
    missingVars: resolved.missingVars,
    warnings: resolved.warnings
  };
}
__name(getSafeEmailDiagnostics, "getSafeEmailDiagnostics");
function escapeHtml(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
__name(escapeHtml, "escapeHtml");
function resolveOfficialWebsiteUrl(env) {
  const url = (env.FRONTEND_URL || env.APP_URL || "https://rudraatmamusicdistribution.online").trim().replace(/\/+$/, "");
  return url || "https://rudraatmamusicdistribution.online";
}
__name(resolveOfficialWebsiteUrl, "resolveOfficialWebsiteUrl");
function buildOtpEmailTemplate(params) {
  const rawOtp = String(params.otp || "").trim();
  const cleanOtp = escapeHtml(rawOtp);
  const expiryMinutes = params.expiryMinutes ?? OTP_EXPIRY_MINUTES;
  const websiteUrl = params.websiteUrl || "https://rudraatmamusicdistribution.online";
  const htmlBody = `<!doctype html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${OTP_EMAIL_SUBJECT}</title></head>
<body style="margin:0;padding:0;background-color:#07070a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#07070a;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#0d0d12;border:1px solid #8a6d1f;border-radius:16px;overflow:hidden;">
        <tr><td style="height:4px;background-color:#d4af37;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 32px 22px 32px;border-bottom:1px solid #262115;text-align:center;background-color:#0a0a0e;">
          <div style="display:inline-block;padding:6px 16px;border:1px solid #8a6d1f;border-radius:999px;background-color:#15120a;color:#facc15;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">
            RUDRAATMA MUSIC DISTRIBUTION
          </div>
        </td></tr>
        <tr><td style="padding:30px 32px 28px 32px;">
          <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#f8fafc;font-weight:600;">Hello,</p>
          <p style="margin:0 0 16px 0;font-size:18px;line-height:1.45;font-weight:700;color:#facc15;">Welcome to Rudraatma Music Distribution!</p>
          <p style="margin:0 0 22px 0;font-size:15px;line-height:1.65;color:#e2e8f0;">
            Your One-Time Password (OTP) for verifying your email address and securely accessing your Rudraatma account is:
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 26px 0;">
            <tr><td align="center" style="background-color:#131008;border:2px solid #d4af37;border-radius:12px;padding:24px 16px;">
              <div style="font-family:'Courier New',Courier,monospace;font-size:38px;line-height:1.15;font-weight:800;letter-spacing:10px;color:#facc15;margin:0;padding-left:10px;">${cleanOtp}</div>
            </td></tr>
          </table>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;background-color:#111118;border:1px solid #2b2517;border-left:3px solid #d4af37;border-radius:8px;">
            <tr><td style="padding:18px 20px;">
              <p style="margin:0 0 10px 0;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#facc15;">Security Information:</p>
              <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.7;color:#cbd5e1;">
                <li>This OTP is valid for ${expiryMinutes} minutes only.</li>
                <li>Do not share this verification code with anyone.</li>
                <li>Rudraatma representatives will never ask you to disclose your OTP.</li>
                <li>If you did not request this verification code, please ignore this email.</li>
              </ul>
            </td></tr>
          </table>
          <div style="padding-top:18px;border-top:1px solid #262115;font-size:13.5px;line-height:1.7;color:#e2e8f0;">
            <p style="margin:0;">Best Regards,</p>
            <p style="margin:0;font-weight:700;color:#facc15;">Rudraatma Music Distribution</p>
            <p style="margin:4px 0 0 0;color:#cbd5e1;">Official Website: <a href="${escapeHtml(websiteUrl)}" style="color:#facc15;text-decoration:none;">${escapeHtml(websiteUrl)}</a></p>
            <p style="margin:2px 0 0 0;color:#cbd5e1;">Email: <a href="mailto:${OFFICIAL_COMPANY_EMAIL}" style="color:#facc15;text-decoration:none;">${OFFICIAL_COMPANY_EMAIL}</a></p>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  const textBody = [
    "Hello,",
    "",
    "Welcome to Rudraatma Music Distribution!",
    "",
    "Your One-Time Password (OTP) for verifying your email address and securely accessing your Rudraatma account is:",
    "",
    rawOtp,
    "",
    `This OTP is valid for ${expiryMinutes} minutes only. Do not share it with anyone.`,
    "",
    "Best Regards,",
    "Rudraatma Music Distribution",
    `Official Website: ${websiteUrl}`,
    `Email: ${OFFICIAL_COMPANY_EMAIL}`
  ].join("\n");
  return { subject: OTP_EMAIL_SUBJECT, htmlBody, textBody };
}
__name(buildOtpEmailTemplate, "buildOtpEmailTemplate");
async function sendAppsScriptOtpEmail(env, params, fetcher = fetch) {
  const config = resolveAppsScriptEmailConfig(env);
  const senderDisplay = `"${OFFICIAL_SENDER_NAME}" <${config.senderEmail}>`;
  if (!config.configured) {
    return {
      success: false,
      delivered: false,
      missingConfig: true,
      error: `Email delivery is not configured on the server (missing: ${config.missingVars.join(", ")}).`,
      sender: senderDisplay,
      senderAddress: config.senderEmail
    };
  }
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanOtp = String(params.otp).trim();
  const websiteUrl = resolveOfficialWebsiteUrl(env);
  const emailTemplate = buildOtpEmailTemplate({ otp: cleanOtp, purpose: params.purpose, websiteUrl });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMsOverride ?? config.timeoutMs);
  const startedAt = Date.now();
  try {
    const response = await fetcher(config.url, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        secret: config.secret,
        email: normalizedEmail,
        otp: cleanOtp,
        type: "otp",
        purpose: params.purpose,
        brandName: "Rudraatma Music Distribution",
        expiresInMinutes: OTP_EXPIRY_MINUTES,
        websiteUrl,
        supportEmail: OFFICIAL_COMPANY_EMAIL,
        replyTo: OFFICIAL_COMPANY_EMAIL,
        subject: emailTemplate.subject,
        htmlBody: emailTemplate.htmlBody,
        html: emailTemplate.htmlBody,
        textBody: emailTemplate.textBody,
        message: emailTemplate.textBody
      }),
      signal: controller.signal
    });
    const latencyMs = Date.now() - startedAt;
    const rawBody = await response.text();
    let parsed = null;
    try {
      parsed = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      parsed = null;
    }
    const ok = Boolean(response.ok && parsed && typeof parsed === "object" && parsed.success === true);
    if (!ok) {
      const upstreamError = parsed && typeof parsed.error === "string" ? redactSensitiveText(parsed.error, config.url, config.secret) : !response.ok ? `Email relay returned HTTP ${response.status}.` : 'Email relay did not return {"success":true}.';
      return {
        success: false,
        delivered: false,
        error: `Email delivery failed: ${upstreamError}`,
        sender: senderDisplay,
        senderAddress: config.senderEmail,
        latencyMs
      };
    }
    return {
      success: true,
      delivered: true,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout = err?.name === "AbortError";
    const rawReason = isTimeout ? "Timed out" : err?.message || "Network or relay error";
    return {
      success: false,
      delivered: false,
      error: isTimeout ? "Email delivery timed out while contacting the mail relay. Please try again." : `Email delivery failed: ${redactSensitiveText(String(rawReason), config.url, config.secret)}`,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } finally {
    clearTimeout(timer);
  }
}
__name(sendAppsScriptOtpEmail, "sendAppsScriptOtpEmail");
async function sendArtistNotificationEmail(env, sql, params, fetcher = fetch) {
  const jobId = `mail_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const normalizedEmail = params.email.trim().toLowerCase();
  const config = resolveAppsScriptEmailConfig(env);
  const senderDisplay = `"${OFFICIAL_SENDER_NAME}" <${config.senderEmail}>`;
  const websiteUrl = resolveOfficialWebsiteUrl(env);
  if (sql) {
    await dbQueueEmailJob(sql, {
      id: jobId,
      recipientEmail: normalizedEmail,
      subject: params.subject,
      purpose: params.purpose,
      payload: { title: params.title, bodyPreview: params.body.slice(0, 240) },
      status: "QUEUED"
    }).catch(() => {
    });
  }
  if (!config.configured) {
    const errText = `Email relay unconfigured (missing: ${config.missingVars.join(", ")}). Queued in email_queue.`;
    if (sql) {
      await dbQueueEmailJob(sql, {
        id: jobId,
        recipientEmail: normalizedEmail,
        subject: params.subject,
        purpose: params.purpose,
        payload: { title: params.title },
        status: "FAILED",
        lastError: errText
      }).catch(() => {
      });
    }
    return {
      success: false,
      delivered: false,
      missingConfig: true,
      error: errText,
      sender: senderDisplay,
      senderAddress: config.senderEmail
    };
  }
  const safeTitle = escapeHtml(params.title);
  const safeBody = escapeHtml(params.body).replace(/\r?\n/g, "<br />");
  const htmlBody = `<!doctype html><html lang="en"><head><meta charset="UTF-8" /></head><body style="margin:0;padding:24px;background:#07070a;color:#f8fafc;font-family:sans-serif;"><div style="max-width:580px;margin:0 auto;background:#0d0d12;border:1px solid #8a6d1f;border-radius:14px;padding:24px;"><div style="color:#facc15;font-size:11px;font-weight:700;letter-spacing:2px;">RUDRAATMA MUSIC DISTRIBUTION</div><h1 style="color:#fff;font-size:20px;">${safeTitle}</h1><div style="font-size:14px;line-height:1.6;color:#e2e8f0;">${safeBody}</div><hr style="border:none;border-top:1px solid #262115;margin:20px 0;" /><div style="font-size:12px;color:#94a3b8;">${escapeHtml(websiteUrl)} | ${OFFICIAL_SUPPORT_EMAIL}</div></div></body></html>`;
  const textBody = `${params.title}

${params.body}

Rudraatma Music Distribution
Website: ${websiteUrl}
Support: ${OFFICIAL_SUPPORT_EMAIL}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  const startedAt = Date.now();
  try {
    const response = await fetcher(config.url, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        secret: config.secret,
        email: normalizedEmail,
        subject: params.subject,
        title: params.title,
        message: params.body,
        htmlBody,
        textBody,
        supportEmail: OFFICIAL_SUPPORT_EMAIL,
        type: "notification",
        purpose: params.purpose
      }),
      signal: controller.signal
    });
    const latencyMs = Date.now() - startedAt;
    const rawBody = await response.text();
    let parsed = null;
    try {
      parsed = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      parsed = null;
    }
    const ok = Boolean(response.ok && parsed && typeof parsed === "object" && parsed.success === true);
    if (sql) {
      await dbQueueEmailJob(sql, {
        id: jobId,
        recipientEmail: normalizedEmail,
        subject: params.subject,
        purpose: params.purpose,
        payload: { title: params.title },
        status: ok ? "SENT" : "FAILED",
        lastError: ok ? void 0 : `Relay status ${response.status}`
      }).catch(() => {
      });
    }
    return {
      success: ok,
      delivered: ok,
      error: ok ? void 0 : `Notification email relay status ${response.status}`,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const safeReason = redactSensitiveText(String(err?.message || "Relay request failed"), config.url, config.secret);
    if (sql) {
      await dbQueueEmailJob(sql, {
        id: jobId,
        recipientEmail: normalizedEmail,
        subject: params.subject,
        purpose: params.purpose,
        payload: { title: params.title },
        status: "FAILED",
        lastError: safeReason
      }).catch(() => {
      });
    }
    return {
      success: false,
      delivered: false,
      error: safeReason,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } finally {
    clearTimeout(timer);
  }
}
__name(sendArtistNotificationEmail, "sendArtistNotificationEmail");
function buildPromotionalEmailTemplate(params) {
  const websiteUrl = params.websiteUrl || "https://rudraatmamusicdistribution.online";
  const safeSubject = escapeHtml(params.subject.trim() || "Rudraatma Music Distribution Update");
  const safeHeadline = escapeHtml(params.headline.trim() || params.subject.trim());
  const safeCategory = escapeHtml((params.categoryLabel || "ANNOUNCEMENT & OFFERS").trim().toUpperCase());
  const greetingName = params.recipientName?.trim() ? `Hello ${escapeHtml(params.recipientName.trim())},` : "Hello Artist,";
  const greetingPlain = params.recipientName?.trim() ? `Hello ${params.recipientName.trim()},` : "Hello Artist,";
  const paragraphs = String(params.bodyText || "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const htmlParagraphs = (paragraphs.length ? paragraphs : [String(params.bodyText || "")]).map((p) => `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.68;color:#e2e8f0;">${escapeHtml(p).replace(/\r?\n/g, "<br />")}</p>`).join("\n");
  const unsubUrl = params.unsubscribeUrl?.trim() || `${websiteUrl}/dashboard/profile`;
  const cleanCtaLabel = params.ctaLabel?.trim();
  const cleanCtaUrl = params.ctaUrl?.trim();
  const safeCtaUrl = cleanCtaUrl && /^https?:\/\//i.test(cleanCtaUrl) ? escapeHtml(cleanCtaUrl) : websiteUrl;
  const ctaHtml = cleanCtaLabel ? `<p style="margin:22px 0;"><a href="${safeCtaUrl}" style="display:inline-block;padding:12px 24px;background:#d4af37;color:#07070a;font-weight:700;text-decoration:none;border-radius:8px;">${escapeHtml(cleanCtaLabel)}</a></p>` : "";
  const htmlBody = `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>${safeSubject}</title></head><body style="margin:0;padding:24px;background:#07070a;color:#f8fafc;font-family:sans-serif;"><div style="max-width:600px;margin:0 auto;background:#0d0d12;border:1px solid #8a6d1f;border-radius:14px;overflow:hidden;"><div style="padding:24px;border-bottom:1px solid #262115;"><div style="color:#facc15;font-size:11px;font-weight:700;letter-spacing:2px;">RUDRAATMA MUSIC DISTRIBUTION \xB7 ${safeCategory}</div><h1 style="margin:10px 0 0 0;font-size:22px;color:#fff;">${safeHeadline}</h1></div><div style="padding:24px;"><p style="color:#facc15;font-weight:600;">${greetingName}</p>${htmlParagraphs}${ctaHtml}</div><div style="padding:16px 24px;background:#09090d;border-top:1px solid #262115;font-size:12px;color:#94a3b8;text-align:center;">Prefer not to receive promotional emails? <a href="${escapeHtml(unsubUrl)}" style="color:#facc15;">Unsubscribe here</a>.</div></div></body></html>`;
  const textBody = [
    "RUDRAATMA MUSIC DISTRIBUTION",
    params.headline.trim(),
    "",
    greetingPlain,
    "",
    params.bodyText.trim(),
    ...cleanCtaLabel ? ["", `${cleanCtaLabel}: ${cleanCtaUrl || websiteUrl}`] : [],
    "",
    `To unsubscribe from promotional updates, visit: ${unsubUrl}`
  ].join("\n");
  return { subject: params.subject.trim(), htmlBody, textBody };
}
__name(buildPromotionalEmailTemplate, "buildPromotionalEmailTemplate");
async function sendPromotionalEmail(env, sql, params, fetcher = fetch) {
  const jobId = `promo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const normalizedEmail = params.email.trim().toLowerCase();
  const config = resolveAppsScriptEmailConfig(env);
  const senderDisplay = `"${OFFICIAL_SENDER_NAME}" <${config.senderEmail}>`;
  const rendered = buildPromotionalEmailTemplate({
    ...params,
    websiteUrl: resolveOfficialWebsiteUrl(env)
  });
  await dbQueueEmailJob(sql, {
    id: jobId,
    recipientEmail: normalizedEmail,
    subject: rendered.subject,
    purpose: "promotional_campaign",
    payload: { campaignId: params.campaignId, headline: params.headline },
    status: "QUEUED"
  }).catch(() => {
  });
  if (!config.configured) {
    const errText = `Email relay unconfigured (missing: ${config.missingVars.join(", ")}).`;
    await dbQueueEmailJob(sql, {
      id: jobId,
      recipientEmail: normalizedEmail,
      subject: rendered.subject,
      purpose: "promotional_campaign",
      payload: { campaignId: params.campaignId },
      status: "FAILED",
      lastError: errText
    }).catch(() => {
    });
    return {
      success: false,
      delivered: false,
      missingConfig: true,
      error: errText,
      sender: senderDisplay,
      senderAddress: config.senderEmail
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  const startedAt = Date.now();
  try {
    const response = await fetcher(config.url, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        secret: config.secret,
        email: normalizedEmail,
        subject: rendered.subject,
        title: params.headline,
        message: rendered.textBody,
        htmlBody: rendered.htmlBody,
        textBody: rendered.textBody,
        supportEmail: OFFICIAL_COMPANY_EMAIL,
        replyTo: OFFICIAL_COMPANY_EMAIL,
        type: "promotional",
        purpose: "promotional_campaign",
        campaignId: params.campaignId
      }),
      signal: controller.signal
    });
    const latencyMs = Date.now() - startedAt;
    const rawBody = await response.text();
    let parsed = null;
    try {
      parsed = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      parsed = null;
    }
    const ok = Boolean(response.ok && parsed && typeof parsed === "object" && parsed.success === true);
    const errorMsg = ok ? void 0 : typeof parsed?.error === "string" ? redactSensitiveText(parsed.error, config.url, config.secret) : `Relay status ${response.status}`;
    await dbQueueEmailJob(sql, {
      id: jobId,
      recipientEmail: normalizedEmail,
      subject: rendered.subject,
      purpose: "promotional_campaign",
      payload: { campaignId: params.campaignId },
      status: ok ? "SENT" : "FAILED",
      lastError: errorMsg
    }).catch(() => {
    });
    return {
      success: ok,
      delivered: ok,
      error: errorMsg,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const safeReason = redactSensitiveText(String(err?.message || "Relay request failed"), config.url, config.secret);
    await dbQueueEmailJob(sql, {
      id: jobId,
      recipientEmail: normalizedEmail,
      subject: rendered.subject,
      purpose: "promotional_campaign",
      payload: { campaignId: params.campaignId },
      status: "FAILED",
      lastError: safeReason
    }).catch(() => {
    });
    return {
      success: false,
      delivered: false,
      error: safeReason,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } finally {
    clearTimeout(timer);
  }
}
__name(sendPromotionalEmail, "sendPromotionalEmail");

// src/lib/otp.ts
var OTP_EXPIRY_MINUTES2 = 10;
var OTP_EXPIRY_SECONDS = OTP_EXPIRY_MINUTES2 * 60;
var OTP_EXPIRY_MS = OTP_EXPIRY_SECONDS * 1e3;
var OTP_COOLDOWN_SECONDS = 60;
var OTP_COOLDOWN_MS = OTP_COOLDOWN_SECONDS * 1e3;
var OTP_MAX_ATTEMPTS = 5;
var OTP_REQUEST_WINDOW_MS = 15 * 60 * 1e3;
var OTP_MAX_REQUESTS_PER_WINDOW = 5;
function normalizeOtpEmail(email) {
  return String(email || "").trim().toLowerCase();
}
__name(normalizeOtpEmail, "normalizeOtpEmail");
async function hashOtpCode(email, purpose, code) {
  const normalizedEmail = normalizeOtpEmail(email);
  const cleanCode = String(code || "").trim();
  const salt = toHex(randomBytes2(16));
  const digest = await sha256Hex(`${salt}|${normalizedEmail}|${purpose}|${cleanCode}`);
  return `${salt}$${digest}`;
}
__name(hashOtpCode, "hashOtpCode");
async function verifyOtpHash(email, purpose, enteredCode, storedHash) {
  const cleanCode = String(enteredCode || "").trim();
  if (!/^\d{6}$/.test(cleanCode) || !storedHash) return false;
  const normalizedEmail = normalizeOtpEmail(email);
  if (storedHash.includes("$")) {
    const [salt, expectedHex] = storedHash.split("$");
    if (!salt || !expectedHex || !/^[a-f0-9]{64}$/i.test(expectedHex)) return false;
    const computedHex = await sha256Hex(`${salt}|${normalizedEmail}|${purpose}|${cleanCode}`);
    return timingSafeEqualHex(expectedHex, computedHex);
  }
  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    const computedHex = await sha256Hex(cleanCode);
    return timingSafeEqualHex(storedHash, computedHex);
  }
  return false;
}
__name(verifyOtpHash, "verifyOtpHash");
function checkOtpCooldown(existingOtp, now = Date.now()) {
  if (!existingOtp || typeof existingOtp.lastSentAt !== "number") {
    return { allowed: true, remainingSeconds: 0 };
  }
  const elapsed = now - existingOtp.lastSentAt;
  if (elapsed < OTP_COOLDOWN_MS) {
    return {
      allowed: false,
      remainingSeconds: Math.max(1, Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1e3))
    };
  }
  return { allowed: true, remainingSeconds: 0 };
}
__name(checkOtpCooldown, "checkOtpCooldown");
async function createOtpRecord(params) {
  const now = params.now ?? Date.now();
  const normalizedEmail = normalizeOtpEmail(params.email);
  const code = params.code ?? randomOtpCode();
  const record = {
    email: normalizedEmail,
    codeHash: await hashOtpCode(normalizedEmail, params.purpose, code),
    expiresAt: now + OTP_EXPIRY_MS,
    attempts: 0,
    lastSentAt: now,
    purpose: params.purpose
  };
  return { code, record };
}
__name(createOtpRecord, "createOtpRecord");
async function verifyOtpSubmission(params) {
  const now = params.now ?? Date.now();
  const normalizedEmail = normalizeOtpEmail(params.email);
  const record = await dbGetOtp(params.sql, normalizedEmail, params.purpose);
  if (!record || record.email !== normalizedEmail || record.purpose !== params.purpose) {
    return {
      ok: false,
      status: 400,
      error: params.missingMessage || "No active verification code was requested for this email. Please request a new code."
    };
  }
  if (now > record.expiresAt) {
    await dbDeleteOtp(params.sql, normalizedEmail, params.purpose);
    return {
      ok: false,
      status: 400,
      error: params.expiredMessage || "This verification code has expired (10-minute limit). Please request a fresh code."
    };
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await dbDeleteOtp(params.sql, normalizedEmail, params.purpose);
    return {
      ok: false,
      status: 429,
      error: params.lockedMessage || "Too many incorrect attempts (maximum 5 attempts reached). Please request a new verification code."
    };
  }
  const isValid = await verifyOtpHash(normalizedEmail, params.purpose, params.enteredCode, record.codeHash);
  if (!isValid) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await dbDeleteOtp(params.sql, normalizedEmail, params.purpose);
      return {
        ok: false,
        status: 429,
        error: params.lockedMessage || "Too many incorrect attempts (maximum 5 attempts reached). For your security, this verification code has been invalidated. Please request a new code."
      };
    }
    await dbSaveOtp(params.sql, record);
    const remaining = OTP_MAX_ATTEMPTS - record.attempts;
    const label = params.invalidPrefix || "Invalid verification code";
    return {
      ok: false,
      status: 400,
      error: `${label}. ${remaining} attempt(s) remaining.`
    };
  }
  await dbDeleteOtp(params.sql, normalizedEmail, params.purpose);
  return { ok: true };
}
__name(verifyOtpSubmission, "verifyOtpSubmission");
async function checkOtpRequestQuota(sql, email, purpose, now = Date.now()) {
  return dbCheckOtpQuota(sql, normalizeOtpEmail(email), purpose, OTP_REQUEST_WINDOW_MS, OTP_MAX_REQUESTS_PER_WINDOW, now);
}
__name(checkOtpRequestQuota, "checkOtpRequestQuota");
async function recordOtpRequest(sql, email, purpose, now = Date.now()) {
  await dbRecordOtpQuota(sql, normalizeOtpEmail(email), purpose, OTP_REQUEST_WINDOW_MS, now);
}
__name(recordOtpRequest, "recordOtpRequest");

// src/middleware/auth.ts
var SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1e3;
var SESSION_ABSOLUTE_MAX_MS = 4 * 60 * 60 * 1e3;
async function resolveAuthenticatedSession(c) {
  const cached = c.get("authUser");
  const cachedSess = c.get("authSession");
  if (cached && cachedSess) {
    return { user: cached, session: cachedSess };
  }
  const authHeader = c.req.header("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const sql = c.get("sql");
  const session = await dbGetSession(sql, token);
  if (!session) return null;
  const now = Date.now();
  const createdAt = session.createdAt ?? session.expiresAt;
  if (now > session.expiresAt || now - createdAt > SESSION_ABSOLUTE_MAX_MS) {
    await dbDeleteSession(sql, token);
    return null;
  }
  const user = await dbGetUserById(sql, session.userId);
  if (!user || !user.isActive || user.accountStatus === "suspended" || user.accountStatus === "terminated") {
    await dbDeleteSession(sql, token);
    return null;
  }
  session.lastSeenAt = now;
  const maxAllowedExpiry = createdAt + SESSION_ABSOLUTE_MAX_MS;
  session.expiresAt = Math.min(now + SESSION_IDLE_TIMEOUT_MS, maxAllowedExpiry);
  await dbSaveSession(sql, session);
  c.set("authUser", user);
  c.set("authSession", session);
  return { user, session };
}
__name(resolveAuthenticatedSession, "resolveAuthenticatedSession");
async function getAuthenticatedUser(c) {
  const resolved = await resolveAuthenticatedSession(c);
  return resolved?.user || null;
}
__name(getAuthenticatedUser, "getAuthenticatedUser");
var requireAdmin = /* @__PURE__ */ __name(async (c, next) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: "Authentication required." }, 401);
  }
  if (user.role !== "admin" && user.role !== "SUPER_ADMIN") {
    return c.json({ error: "Forbidden: Administrator role required." }, 403);
  }
  await next();
}, "requireAdmin");
var requireSuperAdmin = /* @__PURE__ */ __name(async (c, next) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: "Authentication required." }, 401);
  }
  if (user.role !== "SUPER_ADMIN") {
    return c.json({ error: "Forbidden: Super Admin privileges required." }, 403);
  }
  await next();
}, "requireSuperAdmin");

// src/routes/auth.ts
var authRoutes = new Hono3();
authRoutes.post("/api/auth/register", authIpRateLimiter, async (c) => {
  const sql = c.get("sql");
  const settings = await dbGetPlatformSettings(sql);
  if (!settings.newRegistrationsEnabled) {
    return c.json({ error: "New artist registrations are currently paused by the platform administrator." }, 503);
  }
  const body = await parseJsonBody(c);
  const { fullName, email, country, password, selectedPlanId } = body;
  if (!fullName || !email || !country || !password) {
    return c.json({ error: "All fields are required for registration." }, 400);
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return c.json({ error: "Please enter a valid email address." }, 400);
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return c.json({ error: "Password must be at least 8 characters long and include both letters and numbers." }, 400);
  }
  const existing = await dbGetUserByEmail(sql, cleanEmail);
  if (existing && existing.isActive) {
    return c.json({ error: "An active account with this email already exists. Please login instead." }, 409);
  }
  const quota = await checkOtpRequestQuota(sql, cleanEmail, "signup");
  if (!quota.allowed) {
    return c.json(
      { error: `Too many OTP requests for this email. Please wait ${quota.retryAfterSeconds}s and try again.` },
      429
    );
  }
  const existingOtp = await dbGetOtp(sql, cleanEmail, "signup");
  const cooldown = checkOtpCooldown(existingOtp);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting another verification code.` },
      429
    );
  }
  const passwordHash = await hashPassword(password);
  const user = existing ? { ...existing, fullName: fullName.trim(), country: country.trim(), passwordHash, selectedPlanId: selectedPlanId || existing.selectedPlanId } : {
    id: "usr_" + randomHex(4),
    fullName: fullName.trim(),
    email: cleanEmail,
    country: country.trim(),
    passwordHash,
    role: "artist",
    isActive: false,
    accountStatus: "active",
    selectedPlanId,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose: "signup" });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose: "signup" }, c.get("fetcher"));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || "Failed to deliver verification OTP email.", emailError: true }, 502);
  }
  await dbUpsertUser(sql, user);
  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, "signup");
  const dash = await dbGetDashboard(sql, user);
  await dbSaveDashboard(sql, user.id, dash);
  return c.json({
    success: true,
    message: `A 6-digit verification code has been sent to ${cleanEmail}. Please check your inbox.`,
    email: cleanEmail,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});
async function handleVerifySignupOtp(c) {
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const { email } = body;
  const otp = String(body.code ?? body.otp ?? "").trim();
  if (!email || !otp) {
    return c.json({ error: "Email and OTP code are required." }, 400);
  }
  const cleanEmail = email.trim().toLowerCase();
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: "No registration found for this email." }, 404);
  }
  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: "signup",
    enteredCode: otp
  });
  if (!verifyRes.ok) {
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }
  user.isActive = true;
  await dbUpsertUser(sql, user);
  const existingDash = await dbGetDashboard(sql, user);
  await dbSaveDashboard(sql, user.id, existingDash || createEmptyDashboard(user));
  const now = Date.now();
  const token = randomHex(32);
  const session = {
    token,
    userId: user.id,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
  await dbSaveSession(sql, session);
  return c.json({
    success: true,
    token,
    expiresAt: session.expiresAt,
    user: sanitizeUserForClient(user)
  });
}
__name(handleVerifySignupOtp, "handleVerifySignupOtp");
authRoutes.post("/api/auth/verify-otp", authIpRateLimiter, handleVerifySignupOtp);
authRoutes.post("/api/auth/verify-signup-otp", authIpRateLimiter, handleVerifySignupOtp);
authRoutes.post("/api/auth/change-registration-email", authIpRateLimiter, async (c) => {
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const oldEmail = (body.oldEmail || "").trim().toLowerCase();
  const newEmail = (body.newEmail || "").trim().toLowerCase();
  if (!oldEmail || !newEmail) {
    return c.json({ error: "Both current and new email addresses are required." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    return c.json({ error: "Please enter a valid new email address." }, 400);
  }
  const existingNew = await dbGetUserByEmail(sql, newEmail);
  if (existingNew && existingNew.isActive) {
    return c.json({ error: "That email address is already registered and verified." }, 409);
  }
  const pendingUser = await dbGetUserByEmail(sql, oldEmail);
  if (!pendingUser || pendingUser.isActive) {
    return c.json({ error: "No pending unverified registration found for the original email." }, 404);
  }
  const { code, record } = await createOtpRecord({ email: newEmail, purpose: "signup" });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: newEmail, otp: code, purpose: "signup" }, c.get("fetcher"));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || "Failed to deliver OTP to new email." }, 502);
  }
  pendingUser.email = newEmail;
  await dbDeleteOtp(sql, oldEmail, "signup");
  await dbDeleteUserByEmail(sql, oldEmail);
  await dbUpsertUser(sql, pendingUser);
  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, newEmail, "signup");
  return c.json({
    success: true,
    email: newEmail,
    message: `Verification code sent to ${newEmail}.`
  });
});
authRoutes.post("/api/auth/login", authIpRateLimiter, async (c) => {
  const sql = c.get("sql");
  await bootstrapSuperAdminIfNeeded(sql, c.env);
  const body = await parseJsonBody(c);
  const { email, password } = body;
  if (!email || !password) {
    return c.json({ error: "Email and password are required." }, 400);
  }
  const cleanEmail = email.trim().toLowerCase();
  const now = Date.now();
  const attemptState = await dbGetLoginAttempt(sql, cleanEmail);
  if (attemptState && attemptState.lockedUntil > now) {
    const minsLeft = Math.max(1, Math.ceil((attemptState.lockedUntil - now) / 6e4));
    return c.json(
      { error: `Account temporarily locked due to multiple failed attempts. Please retry in ${minsLeft} minute(s).` },
      429
    );
  }
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: "Invalid email or password." }, 401);
  }
  const passRes = await verifyAndUpgradePassword(
    user,
    password,
    c.env,
    (u) => dbUpsertUser(sql, u),
    c.get("fetcher")
  );
  if (!passRes.valid) {
    const prevCount = attemptState && now - attemptState.lastAttempt < 15 * 60 * 1e3 ? attemptState.count : 0;
    const nextCount = prevCount + 1;
    const lockedUntil = nextCount >= 5 ? now + 15 * 60 * 1e3 : 0;
    await dbSaveLoginAttempt(sql, cleanEmail, { count: nextCount, lockedUntil, lastAttempt: now });
    return c.json({ error: passRes.cpuLimitNote || "Invalid email or password." }, 401);
  }
  await dbDeleteLoginAttempt(sql, cleanEmail);
  if (user.accountStatus === "suspended" || user.accountStatus === "terminated") {
    return c.json(
      { error: user.statusReason || `Your account has been ${user.accountStatus}. Contact Rudraatma Support.` },
      403
    );
  }
  if (!user.isActive) {
    const { code: code2, record: record2 } = await createOtpRecord({ email: cleanEmail, purpose: "signup" });
    const mailRes = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code2, purpose: "signup" }, c.get("fetcher"));
    if (!mailRes.delivered) {
      return c.json({ error: mailRes.error || "Account pending verification, and OTP delivery failed." }, 502);
    }
    await dbSaveOtp(sql, record2);
    return c.json(
      {
        error: "Email verification is required before signing in. A fresh verification OTP has been sent to your email.",
        needsVerification: true,
        requiresVerification: true,
        email: cleanEmail
      },
      403
    );
  }
  if (user.role === "SUPER_ADMIN") {
    const settings = await dbGetPlatformSettings(sql);
    if (settings.adminTwoFactorEnabled && settings.adminTotpPinHash) {
      return c.json(
        {
          error: "Super Admin 2FA PIN is enabled. Please sign in through the Super Admin Security Portal.",
          redirectTo: "/super-admin/login"
        },
        403
      );
    }
    const token = "sa_" + randomHex(32);
    const session = {
      token,
      userId: user.id,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + SESSION_IDLE_TIMEOUT_MS
    };
    await dbSaveSession(sql, session);
    await dbSaveAuditLog(sql, {
      id: "aud_" + now,
      actorEmail: cleanEmail,
      actorRole: "SUPER_ADMIN",
      action: "SUPER_ADMIN_LOGIN",
      entityType: "session",
      entityId: user.id,
      details: "Super Admin authenticated via /api/auth/login.",
      timestamp: new Date(now).toISOString()
    });
    return c.json({
      success: true,
      requiresOtp: false,
      requiresLoginOtp: false,
      redirectTo: "/super-admin",
      token,
      expiresAt: session.expiresAt,
      user: sanitizeUserForClient(user)
    });
  }
  const existingLoginOtp = await dbGetOtp(sql, cleanEmail, "login");
  const cooldown = checkOtpCooldown(existingLoginOtp, now);
  if (!cooldown.allowed) {
    return c.json(
      { error: `A login verification code was just sent. Please wait ${cooldown.remainingSeconds} seconds before requesting another.` },
      429
    );
  }
  const quota = await checkOtpRequestQuota(sql, cleanEmail, "login", now);
  if (!quota.allowed) {
    return c.json(
      { error: `Too many login OTP requests. Please wait ${quota.retryAfterSeconds}s and try again.` },
      429
    );
  }
  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose: "login", now });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose: "login" }, c.get("fetcher"));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || "Unable to deliver login 2FA OTP email." }, 502);
  }
  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, "login", now);
  return c.json({
    success: true,
    requiresOtp: true,
    requiresLoginOtp: true,
    email: cleanEmail,
    message: `A 6-digit login verification code has been sent to ${cleanEmail}.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});
authRoutes.post("/api/auth/verify-login-otp", authIpRateLimiter, async (c) => {
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const { email } = body;
  const otp = String(body.code ?? body.otp ?? "").trim();
  if (!email || !otp) {
    return c.json({ error: "Email and 6-digit login verification code are required." }, 400);
  }
  const cleanEmail = email.trim().toLowerCase();
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: "Account not found." }, 404);
  }
  if (!user.isActive) {
    return c.json(
      {
        error: "Email verification is required before signing in.",
        needsVerification: true,
        requiresVerification: true,
        email: cleanEmail
      },
      403
    );
  }
  if (user.accountStatus === "suspended" || user.accountStatus === "terminated") {
    return c.json({ error: user.statusReason || `Your account is ${user.accountStatus}.` }, 403);
  }
  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: "login",
    enteredCode: otp,
    missingMessage: "No active login verification code found. Please sign in again.",
    invalidPrefix: "Invalid 2FA verification code"
  });
  if (!verifyRes.ok) {
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }
  const now = Date.now();
  const token = randomHex(32);
  const session = {
    token,
    userId: user.id,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
  await dbSaveSession(sql, session);
  return c.json({
    success: true,
    token,
    expiresAt: session.expiresAt,
    user: sanitizeUserForClient(user)
  });
});
authRoutes.post("/api/auth/resend-otp", authIpRateLimiter, async (c) => {
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const cleanEmail = (body.email || "").trim().toLowerCase();
  const rawPurpose = body.purpose || body.type;
  const purpose = rawPurpose === "login" || rawPurpose === "reset" ? rawPurpose : "signup";
  if (!cleanEmail) {
    return c.json({ error: "Email is required to resend verification code." }, 400);
  }
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: "No account associated with this email address." }, 404);
  }
  const existing = await dbGetOtp(sql, cleanEmail, purpose);
  const cooldown = checkOtpCooldown(existing);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting a new code.` },
      429
    );
  }
  const quota = await checkOtpRequestQuota(sql, cleanEmail, purpose);
  if (!quota.allowed) {
    return c.json(
      { error: `OTP request quota reached. Please wait ${quota.retryAfterSeconds} seconds.` },
      429
    );
  }
  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose }, c.get("fetcher"));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || "Failed to resend OTP email." }, 502);
  }
  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, purpose);
  return c.json({
    success: true,
    message: `A new 6-digit verification code has been sent to ${cleanEmail}.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});
authRoutes.post("/api/auth/forgot-password", authIpRateLimiter, async (c) => {
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const cleanEmail = (body.email || "").trim().toLowerCase();
  if (!cleanEmail) {
    return c.json({ error: "Please enter your registered email address." }, 400);
  }
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({
      success: true,
      message: "If an account matches this email, a 6-digit reset verification code has been sent."
    });
  }
  const existing = await dbGetOtp(sql, cleanEmail, "reset");
  const cooldown = checkOtpCooldown(existing);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting another reset code.` },
      429
    );
  }
  const quota = await checkOtpRequestQuota(sql, cleanEmail, "reset");
  if (!quota.allowed) {
    return c.json(
      { error: `Too many password reset attempts. Please wait ${quota.retryAfterSeconds}s.` },
      429
    );
  }
  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose: "reset" });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose: "reset" }, c.get("fetcher"));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || "Failed to send password reset code." }, 502);
  }
  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, "reset");
  return c.json({
    success: true,
    message: `A 6-digit password reset code has been sent to ${cleanEmail}.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});
authRoutes.post("/api/auth/reset-password", authIpRateLimiter, async (c) => {
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const cleanEmail = (body.email || "").trim().toLowerCase();
  const otp = String(body.code ?? body.otp ?? "").trim();
  const { newPassword } = body;
  if (!cleanEmail || !otp || !newPassword) {
    return c.json({ error: "Email, OTP code, and new password are required." }, 400);
  }
  if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return c.json({ error: "New password must be at least 8 characters long and include both letters and numbers." }, 400);
  }
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: "Account not found." }, 404);
  }
  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: "reset",
    enteredCode: otp,
    invalidPrefix: "Invalid reset OTP"
  });
  if (!verifyRes.ok) {
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }
  user.passwordHash = await hashPassword(newPassword);
  await dbUpsertUser(sql, user);
  await dbDeleteUserSessions(sql, user.id);
  return c.json({
    success: true,
    message: "Password updated successfully. You may now log in with your new credentials."
  });
});
function handleEmailStatus(c) {
  const diag = getSafeEmailDiagnostics(c.env);
  return c.json({
    configured: diag.configured,
    provider: diag.provider,
    transport: diag.transport,
    senderEmail: diag.senderEmail,
    replyTo: diag.replyTo,
    missingVars: diag.missingVars,
    warnings: diag.warnings,
    otpPolicy: {
      expirySeconds: OTP_EXPIRY_SECONDS,
      cooldownSeconds: OTP_COOLDOWN_SECONDS,
      maxAttempts: OTP_MAX_ATTEMPTS
    }
  });
}
__name(handleEmailStatus, "handleEmailStatus");
authRoutes.get("/api/auth/smtp-status", handleEmailStatus);
authRoutes.get("/api/auth/email-status", handleEmailStatus);
authRoutes.get("/api/auth/session", async (c) => {
  const resolved = await resolveAuthenticatedSession(c);
  if (!resolved) {
    return c.json({ error: "Unauthorized or session expired." }, 401);
  }
  return c.json({
    authenticated: true,
    expiresAt: resolved.session.expiresAt,
    user: sanitizeUserForClient(resolved.user)
  });
});
authRoutes.post("/api/auth/logout", async (c) => {
  const authHeader = c.req.header("Authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      await dbDeleteSession(c.get("sql"), token);
    }
  }
  return c.json({ success: true });
});

// src/routes/notifications.ts
var notificationRoutes = new Hono3();
notificationRoutes.get("/api/notifications", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required." }, 401);
  const sql = c.get("sql");
  const now = Date.now();
  const all = await dbListNotificationsForUser(sql, user.id);
  const activeNotifications = all.filter((n) => !n.dismissed_at && (!n.expires_at || n.expires_at > now));
  const unreadCount = activeNotifications.filter((n) => !n.read_at).length;
  return c.json({
    notifications: activeNotifications,
    unreadCount
  });
});
notificationRoutes.post("/api/notifications/:id/dismiss", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required." }, 401);
  const sql = c.get("sql");
  const notif = await dbGetNotificationById(sql, c.req.param("id"));
  if (!notif || notif.recipient_user_id !== user.id) {
    return c.json({ error: "Notification not found." }, 404);
  }
  notif.dismissed_at = (/* @__PURE__ */ new Date()).toISOString();
  notif.read_at = notif.read_at || notif.dismissed_at;
  await dbSaveNotification(sql, notif);
  return c.json({ success: true });
});
notificationRoutes.post("/api/notifications/:id/read", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required." }, 401);
  const sql = c.get("sql");
  const notif = await dbGetNotificationById(sql, c.req.param("id"));
  if (!notif || notif.recipient_user_id !== user.id) {
    return c.json({ error: "Notification not found." }, 404);
  }
  notif.read_at = notif.read_at || (/* @__PURE__ */ new Date()).toISOString();
  await dbSaveNotification(sql, notif);
  return c.json({ success: true });
});

// src/routes/payments.ts
var paymentRoutes = new Hono3();
async function createRazorpayOrderOnGateway(env, params, fetcher = fetch) {
  const keyId = env.RAZORPAY_KEY_ID?.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  const isProd = env.NODE_ENV === "production";
  if (keyId && keySecret && (keyId.startsWith("rzp_test_") || keyId.startsWith("rzp_live_")) && keySecret.length > 5) {
    try {
      const authHeader = "Basic " + base64EncodeText(`${keyId}:${keySecret}`);
      const res = await fetcher("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount: params.amountPaise,
          currency: params.currency,
          receipt: params.receipt,
          notes: params.notes
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.id) {
        return { success: true, orderId: data.id, isReal: true };
      }
      return { success: false, orderId: "", isReal: false, error: data?.error?.description || `Razorpay API returned HTTP ${res.status}` };
    } catch (err) {
      return { success: false, orderId: "", isReal: false, error: err?.message || "Razorpay network failure" };
    }
  }
  if (isProd) {
    return {
      success: false,
      orderId: "",
      isReal: false,
      error: "Payment gateway is not configured for live checkout (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing)."
    };
  }
  return {
    success: true,
    orderId: `order_test_${Date.now().toString().slice(-8)}_${randomHex(4)}`,
    isReal: false
  };
}
__name(createRazorpayOrderOnGateway, "createRazorpayOrderOnGateway");
async function verifyRazorpayPaymentSignature(env, orderId, paymentId, signature) {
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  const isProd = env.NODE_ENV === "production";
  if (keySecret && !orderId.startsWith("order_test_") && !orderId.startsWith("order_sim_")) {
    const generated = await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`);
    return timingSafeEqualHex(generated, signature);
  }
  if (!isProd && !keySecret && orderId.startsWith("order_test_")) {
    return true;
  }
  return false;
}
__name(verifyRazorpayPaymentSignature, "verifyRazorpayPaymentSignature");
async function activatePlanForOrder(sql, order2, paymentId, signature) {
  const user = await dbGetUserById(sql, order2.userId);
  if (!user) return;
  const overrides = await dbGetPlatformSetting(sql, "plan_catalog_overrides");
  const catalog = buildPlanCatalog(overrides || void 0);
  const plan = catalog[order2.planId];
  if (!plan) return;
  order2.status = "paid";
  order2.paymentId = paymentId;
  if (signature) order2.signature = signature;
  order2.paidAt = order2.paidAt || (/* @__PURE__ */ new Date()).toISOString();
  user.selectedPlanId = plan.id;
  const dashboard = await dbGetDashboard(sql, user);
  dashboard.planId = plan.id;
  const now = /* @__PURE__ */ new Date();
  const validityDays = plan.validityDays || (plan.type === "monthly" ? 30 : 365);
  const expiresAtDate = new Date(now.getTime() + validityDays * 864e5).toISOString();
  dashboard.subscription = {
    status: "active",
    planId: plan.id,
    planName: plan.name,
    billingFrequency: plan.type,
    startedAt: now.toISOString(),
    expiresAt: expiresAtDate,
    renewsAt: expiresAtDate.split("T")[0],
    orderId: order2.orderId,
    paymentId,
    amount: plan.priceINR,
    autoRenew: order2.autoRenew,
    paymentStatus: "Verified & Paid",
    daysRemaining: validityDays
  };
  if (!dashboard.transactions.some((t) => t.reference === paymentId)) {
    dashboard.transactions.unshift({
      id: "tx-rzp-" + Date.now().toString().slice(-6),
      type: "Debit",
      amount: plan.priceINR,
      description: `Razorpay Payment: ${plan.name} (${plan.type === "one-time" ? "One-time Release" : plan.type + " Subscription"})`,
      status: "Completed",
      reference: paymentId,
      date: now.toISOString().split("T")[0]
    });
  }
  await dbSaveOrder(sql, order2);
  await dbUpsertUser(sql, user);
  await dbSaveDashboard(sql, user.id, dashboard);
}
__name(activatePlanForOrder, "activatePlanForOrder");
paymentRoutes.get("/api/razorpay/config", (c) => {
  const keyId = c.env.RAZORPAY_KEY_ID?.trim() || "";
  const isConfigured = Boolean(keyId && c.env.RAZORPAY_KEY_SECRET);
  const isLive = keyId.startsWith("rzp_live_");
  return c.json({
    keyId: keyId || "rzp_test_placeholder",
    isConfigured,
    isLive,
    mode: isLive ? "live" : "test",
    companyName: "Rudraatma Music",
    themeColor: "#2563eb"
  });
});
paymentRoutes.post("/api/razorpay/create-order", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required to initiate checkout." }, 401);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const overrides = await dbGetPlatformSetting(sql, "plan_catalog_overrides");
  const catalog = buildPlanCatalog(overrides || void 0);
  const plan = body.planId ? catalog[body.planId] : void 0;
  if (!plan) return c.json({ error: "Invalid product or plan specified in catalogue." }, 400);
  if (plan.enabled === false) {
    return c.json({ error: "This plan is currently disabled and not available for new purchases." }, 400);
  }
  const rapidCheck = await dbCheckIpRateLimit(sql, `rzp_click:${user.id}`, 3e3, 1);
  if (!rapidCheck.allowed) {
    return c.json({ error: "Checkout request is already processing. Please wait." }, 429);
  }
  const orderRes = await createRazorpayOrderOnGateway(
    c.env,
    {
      amountPaise: plan.amountPaise,
      currency: "INR",
      receipt: `rcpt_${Date.now().toString().slice(-8)}`,
      notes: {
        userId: user.id,
        userEmail: user.email,
        planId: plan.id,
        planName: plan.name,
        planType: plan.type
      }
    },
    c.get("fetcher")
  );
  if (!orderRes.success || !orderRes.orderId) {
    return c.json({ error: orderRes.error || "Failed to create payment order on gateway." }, 502);
  }
  const orderRecord = {
    orderId: orderRes.orderId,
    userId: user.id,
    userEmail: user.email,
    userName: user.fullName,
    planId: plan.id,
    planName: plan.name,
    planType: plan.type,
    amount: plan.priceINR,
    amountPaise: plan.amountPaise,
    currency: "INR",
    status: "created",
    recurringConsent: plan.isSubscription ? Boolean(body.autoRenewConsent) : false,
    autoRenew: plan.isSubscription ? Boolean(body.autoRenewConsent) : false,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    isTestMode: !orderRes.isReal
  };
  await dbSaveOrder(sql, orderRecord);
  return c.json({
    success: true,
    orderId: orderRes.orderId,
    amount: plan.priceINR,
    amountPaise: plan.amountPaise,
    currency: "INR",
    plan,
    user: { fullName: user.fullName, email: user.email, country: user.country },
    keyId: c.env.RAZORPAY_KEY_ID?.trim() || "rzp_test_placeholder",
    isTestMode: !orderRes.isReal
  });
});
paymentRoutes.post("/api/razorpay/verify-payment", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required to verify payment." }, 401);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const { orderId, paymentId, signature, planId } = body;
  if (!orderId || !paymentId) {
    return c.json({ error: "Order reference and Payment ID are required." }, 400);
  }
  const order2 = await dbGetOrderById(sql, orderId);
  if (!order2) return c.json({ error: "Order record not found or expired." }, 404);
  if (order2.userId !== user.id) {
    return c.json({ error: "Unauthorized: order belongs to another artist workspace." }, 403);
  }
  if (planId && planId !== order2.planId) {
    return c.json({ error: "Plan mismatch detected during payment verification." }, 400);
  }
  const overrides = await dbGetPlatformSetting(sql, "plan_catalog_overrides");
  const catalog = buildPlanCatalog(overrides || void 0);
  const plan = catalog[order2.planId];
  if (!plan) return c.json({ error: "Plan mismatch during payment reconciliation." }, 400);
  if (order2.status === "paid") {
    return c.json({
      success: true,
      message: "Payment has already been confirmed and plan activated.",
      order: order2,
      plan,
      alreadyProcessed: true
    });
  }
  const validSig = await verifyRazorpayPaymentSignature(c.env, orderId, paymentId, signature || "");
  if (!validSig) {
    order2.status = "failed";
    order2.failureReason = "Cryptographic signature mismatch";
    await dbSaveOrder(sql, order2);
    const sigAudit = {
      id: "aud_" + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: "PAYMENT_SIGNATURE_FAILED",
      entityType: "Order",
      entityId: orderId,
      details: `Payment verification failed for payment ${paymentId}. Signature mismatch.`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
    await dbSaveAuditLog(sql, sigAudit);
    return c.json({ error: "Invalid payment signature. Verification failed on server." }, 400);
  }
  await activatePlanForOrder(sql, order2, paymentId, signature);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: "PAYMENT_VERIFIED_AND_ACTIVATED",
    entityType: "Order",
    entityId: orderId,
    details: `Razorpay payment ${paymentId} verified for ${plan.name} (\u20B9${plan.priceINR}).`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  const dashboard = await dbGetDashboard(sql, user);
  return c.json({
    success: true,
    message: `Payment verified successfully! ${plan.name} is now active.`,
    order: order2,
    plan,
    subscription: dashboard.subscription
  });
});
paymentRoutes.post("/api/razorpay/record-failure", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required." }, 401);
  const sql = c.get("sql");
  const { orderId, reason } = await parseJsonBody(c);
  if (orderId) {
    const order2 = await dbGetOrderById(sql, orderId);
    if (order2 && order2.userId === user.id && order2.status === "created") {
      order2.status = "failed";
      order2.failureReason = reason || "Payment declined or aborted during checkout.";
      await dbSaveOrder(sql, order2);
    }
  }
  return c.json({ success: true, message: "Failure state logged safely without modifying plan access." });
});
paymentRoutes.post("/api/razorpay/record-cancellation", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required." }, 401);
  const sql = c.get("sql");
  const { orderId } = await parseJsonBody(c);
  if (orderId) {
    const order2 = await dbGetOrderById(sql, orderId);
    if (order2 && order2.userId === user.id && order2.status === "created") {
      order2.status = "cancelled";
      order2.failureReason = "Customer closed checkout modal before completion.";
      await dbSaveOrder(sql, order2);
    }
  }
  return c.json({ success: true, message: "Checkout cancellation recorded." });
});
paymentRoutes.post("/api/razorpay/cancel-subscription", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required." }, 401);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  if (!dashboard.subscription) {
    return c.json({ error: "No active subscription found for this account." }, 404);
  }
  dashboard.subscription.autoRenew = false;
  dashboard.subscription.cancelledAt = (/* @__PURE__ */ new Date()).toISOString();
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({
    success: true,
    message: "Auto-renewal has been cancelled. Your current plan benefits remain active through the end of the billing cycle.",
    subscription: dashboard.subscription
  });
});
paymentRoutes.post("/api/razorpay/webhook", async (c) => {
  const webhookSecret = c.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return c.json({ error: "Webhook verification secret not configured." }, 503);
  }
  const signature = c.req.header("x-razorpay-signature") || "";
  const rawBody = await c.req.text();
  const expected = await hmacSha256Hex(webhookSecret, rawBody);
  if (!timingSafeEqualHex(expected, signature)) {
    return c.json({ error: "Invalid webhook signature." }, 400);
  }
  let event = {};
  try {
    event = JSON.parse(rawBody);
  } catch {
    return c.json({ error: "Malformed webhook payload." }, 400);
  }
  const eventId = event.event_id || event.payload?.payment?.entity?.id || `evt_${Date.now()}_${randomHex(3)}`;
  const sql = c.get("sql");
  const recorded = await dbTryRecordWebhookEvent(sql, String(eventId), String(event.event || "unknown"));
  if (!recorded) {
    return c.json({ status: "already_processed" });
  }
  const orderId = event.payload?.payment?.entity?.order_id;
  const paymentId = event.payload?.payment?.entity?.id;
  if (event.event === "payment.captured" && orderId && paymentId) {
    const order2 = await dbGetOrderById(sql, orderId);
    if (order2 && order2.status !== "paid") {
      await activatePlanForOrder(sql, order2, paymentId);
    }
  } else if (event.event === "payment.failed" && orderId) {
    const order2 = await dbGetOrderById(sql, orderId);
    if (order2 && order2.status === "created") {
      order2.status = "failed";
      order2.failureReason = event.payload?.payment?.entity?.error_description || "Webhook: payment failed";
      await dbSaveOrder(sql, order2);
    }
  }
  return c.json({ status: "ok" });
});
paymentRoutes.post("/api/checkout/initiate", (_c) => {
  return _c.json(
    { error: "Deprecated endpoint. Payment must be verified using Razorpay Checkout (/api/razorpay/create-order)." },
    410
  );
});
paymentRoutes.post("/api/checkout/complete", (_c) => {
  return _c.json(
    { error: "Direct plan activation is forbidden. Use cryptographic verification via /api/razorpay/verify-payment." },
    410
  );
});

// src/lib/forecast.ts
function fitLinearRegression(yValues) {
  const n = yValues.length;
  if (n < 2) {
    return { slope: 0, intercept: yValues[0] || 0, rSquared: 1, rmse: 0, predict: /* @__PURE__ */ __name(() => yValues[0] || 0, "predict") };
  }
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += yValues[i];
    sumXY += i * yValues[i];
    sumX2 += i * i;
  }
  const denom = n * sumX2 - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;
  const yMean = sumY / n;
  let ssTot = 0, ssRes = 0;
  for (let i = 0; i < n; i++) {
    const yHat = slope * i + intercept;
    ssTot += Math.pow(yValues[i] - yMean, 2);
    ssRes += Math.pow(yValues[i] - yHat, 2);
  }
  const rSquared = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 1;
  return {
    slope,
    intercept,
    rSquared,
    rmse: Math.sqrt(ssRes / n),
    predict: /* @__PURE__ */ __name((x2) => Math.max(0, slope * x2 + intercept), "predict")
  };
}
__name(fitLinearRegression, "fitLinearRegression");
function fitPolynomialRegression(yValues) {
  const n = yValues.length;
  if (n < 3) {
    const lin = fitLinearRegression(yValues);
    return { predict: lin.predict, rSquared: lin.rSquared };
  }
  const s0 = n;
  let s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
  for (let i = 0; i < n; i++) {
    const x2 = i, y2 = yValues[i], x22 = x2 * x2;
    s1 += x2;
    s2 += x22;
    s3 += x22 * x2;
    s4 += x22 * x22;
    t0 += y2;
    t1 += x2 * y2;
    t2 += x22 * y2;
  }
  const A2 = [
    [s4, s3, s2, t2],
    [s3, s2, s1, t1],
    [s2, s1, s0, t0]
  ];
  for (let i = 0; i < 3; i++) {
    let maxRow = i;
    for (let k = i + 1; k < 3; k++) {
      if (Math.abs(A2[k][i]) > Math.abs(A2[maxRow][i])) maxRow = k;
    }
    [A2[i], A2[maxRow]] = [A2[maxRow], A2[i]];
    const pivot = A2[i][i];
    if (Math.abs(pivot) < 1e-12) continue;
    for (let j = i; j <= 3; j++) A2[i][j] /= pivot;
    for (let k = 0; k < 3; k++) {
      if (k !== i) {
        const factor = A2[k][i];
        for (let j = i; j <= 3; j++) A2[k][j] -= factor * A2[i][j];
      }
    }
  }
  const a2 = A2[0][3] || 0, b2 = A2[1][3] || 0, c = A2[2][3] || 0;
  const yMean = t0 / n;
  let ssTot = 0, ssRes = 0;
  for (let i = 0; i < n; i++) {
    const yHat = a2 * i * i + b2 * i + c;
    ssTot += Math.pow(yValues[i] - yMean, 2);
    ssRes += Math.pow(yValues[i] - yHat, 2);
  }
  return {
    predict: /* @__PURE__ */ __name((x2) => Math.max(0, a2 * x2 * x2 + b2 * x2 + c), "predict"),
    rSquared: ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 1
  };
}
__name(fitPolynomialRegression, "fitPolynomialRegression");
function fitHoltWinters(yValues) {
  const n = yValues.length;
  if (n < 2) {
    return { predict: /* @__PURE__ */ __name(() => yValues[0] || 0, "predict"), alpha: 0.5, beta: 0.2, rSquared: 1, rmse: 0 };
  }
  let bestAlpha = 0.5, bestBeta = 0.2, bestMse = Infinity;
  for (const a2 of [0.2, 0.4, 0.6, 0.8]) {
    for (const b2 of [0.05, 0.1, 0.2, 0.3]) {
      let level2 = yValues[0], trend2 = yValues[1] - yValues[0], mse = 0;
      for (let t = 1; t < n; t++) {
        const err = yValues[t] - (level2 + trend2);
        mse += err * err;
        const nextLevel = a2 * yValues[t] + (1 - a2) * (level2 + trend2);
        trend2 = b2 * (nextLevel - level2) + (1 - b2) * trend2;
        level2 = nextLevel;
      }
      if (mse < bestMse) {
        bestMse = mse;
        bestAlpha = a2;
        bestBeta = b2;
      }
    }
  }
  let level = yValues[0], trend = yValues[1] - yValues[0];
  const inSamplePreds = [yValues[0]];
  for (let t = 1; t < n; t++) {
    inSamplePreds.push(level + trend);
    const nextLevel = bestAlpha * yValues[t] + (1 - bestAlpha) * (level + trend);
    trend = bestBeta * (nextLevel - level) + (1 - bestBeta) * trend;
    level = nextLevel;
  }
  const yMean = yValues.reduce((a2, b2) => a2 + b2, 0) / n;
  let ssTot = 0, ssRes = 0;
  for (let i = 0; i < n; i++) {
    ssTot += Math.pow(yValues[i] - yMean, 2);
    ssRes += Math.pow(yValues[i] - inSamplePreds[i], 2);
  }
  return {
    alpha: bestAlpha,
    beta: bestBeta,
    rSquared: ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 1,
    rmse: Math.sqrt(ssRes / n),
    predict: /* @__PURE__ */ __name((horizon) => Math.max(0, level + horizon * trend), "predict")
  };
}
__name(fitHoltWinters, "fitHoltWinters");
function getNextQuarterMonths(lastMonthStr) {
  let year, monthIndex;
  if (lastMonthStr && lastMonthStr.includes("-")) {
    const parts = lastMonthStr.split("-");
    year = parseInt(parts[0], 10);
    monthIndex = parseInt(parts[1], 10) - 1;
  } else {
    const now = /* @__PURE__ */ new Date();
    year = now.getFullYear();
    monthIndex = now.getMonth();
  }
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const results = [];
  for (let i = 1; i <= 3; i++) {
    monthIndex++;
    if (monthIndex > 11) {
      monthIndex = 0;
      year++;
    }
    results.push({
      month: `${year}-${String(monthIndex + 1).padStart(2, "0")}`,
      monthLabel: `${monthNames[monthIndex]} ${year}`
    });
  }
  return results;
}
__name(getNextQuarterMonths, "getNextQuarterMonths");
function generateRoyaltyForecast(history, options = {}) {
  const modelType = options.modelType || "ensemble";
  const scenario = options.scenario || "baseline";
  const confidenceLevel = options.confidenceLevel || 90;
  const plannedReleases = options.plannedReleases || 0;
  const playlistTraction = Boolean(options.playlistTraction);
  const safeHistory = history.length >= 2 ? history : [
    {
      month: "2025-11",
      monthLabel: "Nov 2025",
      grossRoyalty: 0,
      netRoyalty: 0,
      streams: 0,
      spotify: 0,
      appleMusic: 0,
      youtubeMusic: 0,
      jioSaavn: 0,
      amazonMusic: 0,
      otherDSPs: 0,
      status: "Cleared",
      statementId: "STMT-01"
    },
    {
      month: "2025-12",
      monthLabel: "Dec 2025",
      grossRoyalty: 0,
      netRoyalty: 0,
      streams: 0,
      spotify: 0,
      appleMusic: 0,
      youtubeMusic: 0,
      jioSaavn: 0,
      amazonMusic: 0,
      otherDSPs: 0,
      status: "Cleared",
      statementId: "STMT-02"
    }
  ];
  const n = safeHistory.length;
  const netRoyalties = safeHistory.map((m) => m.netRoyalty);
  const streamCounts = safeHistory.map((m) => m.streams);
  const linNet = fitLinearRegression(netRoyalties);
  const polyNet = fitPolynomialRegression(netRoyalties);
  const hwNet = fitHoltWinters(netRoyalties);
  const linStreams = fitLinearRegression(streamCounts);
  const hwStreams = fitHoltWinters(streamCounts);
  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    ssRes += Math.pow(netRoyalties[i] - linNet.predict(i), 2);
  }
  const stdError = Math.sqrt(ssRes / Math.max(1, n - 2));
  const zScore = confidenceLevel === 95 ? 1.96 : confidenceLevel === 80 ? 1.28 : 1.645;
  const scenarioMultiplier = scenario === "conservative" ? 0.88 : scenario === "optimistic" ? 1.18 : 1;
  const catalystMultiplier = 1 + plannedReleases * 0.08 + (playlistTraction ? 0.12 : 0);
  const totalNet = safeHistory.reduce((acc, m) => acc + m.netRoyalty, 0);
  const dspRatios = {
    spotify: safeHistory.reduce((acc, m) => acc + (m.spotify || 0), 0) / (totalNet || 1),
    appleMusic: safeHistory.reduce((acc, m) => acc + (m.appleMusic || 0), 0) / (totalNet || 1),
    youtubeMusic: safeHistory.reduce((acc, m) => acc + (m.youtubeMusic || 0), 0) / (totalNet || 1),
    jioSaavn: safeHistory.reduce((acc, m) => acc + (m.jioSaavn || 0), 0) / (totalNet || 1),
    amazonMusic: safeHistory.reduce((acc, m) => acc + (m.amazonMusic || 0), 0) / (totalNet || 1),
    otherDSPs: safeHistory.reduce((acc, m) => acc + (m.otherDSPs || 0), 0) / (totalNet || 1)
  };
  if (dspRatios.spotify === 0) {
    dspRatios.spotify = 0.35;
    dspRatios.appleMusic = 0.28;
    dspRatios.youtubeMusic = 0.18;
    dspRatios.jioSaavn = 0.1;
    dspRatios.amazonMusic = 0.05;
    dspRatios.otherDSPs = 0.04;
  }
  const nextMonths = getNextQuarterMonths(safeHistory[safeHistory.length - 1].month);
  const forecastMonths = nextMonths.map((mInfo, index) => {
    const horizon = index + 1;
    const xIndex = n - 1 + horizon;
    let rawNet = 0;
    if (modelType === "linear_regression") rawNet = linNet.predict(xIndex);
    else if (modelType === "polynomial") rawNet = polyNet.predict(xIndex);
    else if (modelType === "holt_winters") rawNet = hwNet.predict(horizon);
    else rawNet = 0.45 * hwNet.predict(horizon) + 0.35 * linNet.predict(xIndex) + 0.2 * polyNet.predict(xIndex);
    const adjustedNet = Math.round(rawNet * scenarioMultiplier * catalystMultiplier * 100) / 100;
    const grossRoyalty = Math.round(adjustedNet * 1.05 * 100) / 100;
    const margin = zScore * stdError * Math.sqrt(1 + horizon / n);
    const lowerBound = Math.max(0, Math.round((adjustedNet - margin) * 100) / 100);
    const upperBound = Math.round((adjustedNet + margin) * 100) / 100;
    const rawStreams = modelType === "holt_winters" ? hwStreams.predict(horizon) : (linStreams.predict(xIndex) + hwStreams.predict(horizon)) / 2;
    const projectedStreams = Math.round(rawStreams * scenarioMultiplier * catalystMultiplier);
    const confidenceScore = Math.max(72, Math.round(96 - horizon * 4.5));
    const [y2, mm] = mInfo.month.split("-");
    const payoutMonth = parseInt(mm, 10) + 1 > 12 ? "01" : String(parseInt(mm, 10) + 2).padStart(2, "0");
    const payoutYear = parseInt(mm, 10) + 1 > 12 ? parseInt(y2, 10) + 1 : y2;
    return {
      month: mInfo.month,
      monthLabel: mInfo.monthLabel,
      isForecast: true,
      projectedNetRoyalty: adjustedNet,
      projectedGrossRoyalty: grossRoyalty,
      lowerBound,
      upperBound,
      projectedStreams,
      confidenceScore,
      spotify: Math.round(adjustedNet * dspRatios.spotify * 100) / 100,
      appleMusic: Math.round(adjustedNet * dspRatios.appleMusic * 100) / 100,
      youtubeMusic: Math.round(adjustedNet * dspRatios.youtubeMusic * 100) / 100,
      jioSaavn: Math.round(adjustedNet * dspRatios.jioSaavn * 100) / 100,
      amazonMusic: Math.round(adjustedNet * dspRatios.amazonMusic * 100) / 100,
      otherDSPs: Math.round(adjustedNet * dspRatios.otherDSPs * 100) / 100,
      projectedPayoutDate: `${payoutYear}-${payoutMonth}-20`
    };
  });
  const projectedQuarterNetTotal = forecastMonths.reduce((sum, m) => sum + m.projectedNetRoyalty, 0);
  const projectedQuarterGrossTotal = forecastMonths.reduce((sum, m) => sum + m.projectedGrossRoyalty, 0);
  const projectedQuarterStreams = forecastMonths.reduce((sum, m) => sum + m.projectedStreams, 0);
  const previousQuarterNetTotal = safeHistory.slice(-3).reduce((sum, m) => sum + m.netRoyalty, 0);
  const projectedQoQGrowth = previousQuarterNetTotal > 0 ? Math.round((projectedQuarterNetTotal - previousQuarterNetTotal) / previousQuarterNetTotal * 1e3) / 10 : 0;
  const projectedAvgRPM = projectedQuarterStreams > 0 ? Math.round(projectedQuarterNetTotal / projectedQuarterStreams * 1e3 * 100) / 100 : 0;
  let sumApe = 0;
  for (let i = 0; i < n; i++) {
    const actual = netRoyalties[i];
    if (actual > 0) sumApe += Math.abs((actual - linNet.predict(i)) / actual);
  }
  const mape = Math.round(sumApe / Math.max(1, n) * 1e3) / 10;
  const rSquared = modelType === "polynomial" ? Math.round(polyNet.rSquared * 1e3) / 1e3 : modelType === "holt_winters" ? Math.round(hwNet.rSquared * 1e3) / 1e3 : Math.round(linNet.rSquared * 1e3) / 1e3;
  const rmse = Math.round(linNet.rmse * 100) / 100;
  const combinedChartData = safeHistory.map((m) => ({
    month: m.month,
    monthLabel: m.monthLabel,
    isForecast: false,
    actualNet: m.netRoyalty,
    actualGross: m.grossRoyalty,
    actualStreams: m.streams,
    status: m.status,
    spotify: m.spotify,
    appleMusic: m.appleMusic,
    youtubeMusic: m.youtubeMusic,
    jioSaavn: m.jioSaavn,
    amazonMusic: m.amazonMusic,
    otherDSPs: m.otherDSPs
  }));
  const lastActual = safeHistory[safeHistory.length - 1];
  if (lastActual && combinedChartData.length > 0) {
    const anchor = combinedChartData[combinedChartData.length - 1];
    anchor.forecastNet = anchor.actualNet;
    anchor.lowerBound = anchor.actualNet;
    anchor.upperBound = anchor.actualNet;
    anchor.rangeSpan = [anchor.actualNet || 0, anchor.actualNet || 0];
  }
  for (const fm of forecastMonths) {
    combinedChartData.push({
      month: fm.month,
      monthLabel: fm.monthLabel + " (Proj)",
      isForecast: true,
      forecastNet: fm.projectedNetRoyalty,
      forecastGross: fm.projectedGrossRoyalty,
      forecastStreams: fm.projectedStreams,
      lowerBound: fm.lowerBound,
      upperBound: fm.upperBound,
      rangeSpan: [fm.lowerBound, fm.upperBound],
      spotify: fm.spotify,
      appleMusic: fm.appleMusic,
      youtubeMusic: fm.youtubeMusic,
      jioSaavn: fm.jioSaavn,
      amazonMusic: fm.amazonMusic,
      otherDSPs: fm.otherDSPs,
      status: "Projected"
    });
  }
  const startM = forecastMonths[0]?.monthLabel.split(" ")[0] || "";
  const endM = forecastMonths[2]?.monthLabel || "";
  return {
    quarterLabel: `Next Quarter (${startM} \u2013 ${endM})`,
    projectedQuarterNetTotal,
    projectedQuarterGrossTotal,
    projectedQuarterStreams,
    previousQuarterNetTotal,
    projectedQoQGrowth,
    projectedAvgRPM,
    rSquared,
    mape,
    rmse,
    modelType,
    scenario,
    forecastMonths,
    combinedChartData
  };
}
__name(generateRoyaltyForecast, "generateRoyaltyForecast");

// src/lib/pdf.ts
function filterMonthlyRoyalties(records, options) {
  const cleanMonth = (options.month || "").trim();
  const cleanFrom = (options.fromMonth || "").trim();
  const cleanTo = (options.toMonth || "").trim();
  const cleanStatus = (options.status || "").trim();
  return records.filter((item) => {
    if (cleanMonth && item.month !== cleanMonth) return false;
    if (cleanFrom && item.month < cleanFrom) return false;
    if (cleanTo && item.month > cleanTo) return false;
    if (cleanStatus && cleanStatus.toLowerCase() !== "all" && item.status.toLowerCase() !== cleanStatus.toLowerCase()) {
      return false;
    }
    return true;
  }).slice().sort((a2, b2) => a2.month.localeCompare(b2.month));
}
__name(filterMonthlyRoyalties, "filterMonthlyRoyalties");
function escapeCsvCell(value) {
  const str = value === void 0 || value === null ? "" : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}
__name(escapeCsvCell, "escapeCsvCell");
function generateRoyaltyCsv(records) {
  const headers = [
    "Statement ID",
    "Month Code",
    "Reporting Cycle",
    "Status",
    "Verified Streams",
    "Gross Royalty (INR)",
    "Artist Net Share (INR)",
    "Avg RPM (INR)",
    "Spotify (INR)",
    "Apple Music (INR)",
    "YouTube Music (INR)",
    "JioSaavn (INR)",
    "Amazon Music (INR)",
    "Other DSPs (INR)",
    "Settlement Date"
  ];
  const rows = records.map((r) => {
    const rpm = r.streams > 0 ? r.netRoyalty / r.streams * 1e3 : 0;
    return [
      r.statementId,
      r.month,
      r.monthLabel,
      r.status,
      r.streams,
      r.grossRoyalty.toFixed(2),
      r.netRoyalty.toFixed(2),
      rpm.toFixed(2),
      r.spotify.toFixed(2),
      r.appleMusic.toFixed(2),
      r.youtubeMusic.toFixed(2),
      r.jioSaavn.toFixed(2),
      r.amazonMusic.toFixed(2),
      r.otherDSPs.toFixed(2),
      r.payoutDate || "In Clearance Pipeline"
    ];
  });
  if (records.length > 0) {
    const totals = records.reduce(
      (acc, r) => {
        acc.streams += r.streams || 0;
        acc.gross += r.grossRoyalty || 0;
        acc.net += r.netRoyalty || 0;
        acc.spotify += r.spotify || 0;
        acc.apple += r.appleMusic || 0;
        acc.youtube += r.youtubeMusic || 0;
        acc.jio += r.jioSaavn || 0;
        acc.amazon += r.amazonMusic || 0;
        acc.other += r.otherDSPs || 0;
        return acc;
      },
      { streams: 0, gross: 0, net: 0, spotify: 0, apple: 0, youtube: 0, jio: 0, amazon: 0, other: 0 }
    );
    const totalRpm = totals.streams > 0 ? totals.net / totals.streams * 1e3 : 0;
    rows.push([
      "SUMMARY TOTAL",
      "",
      `${records.length} Month(s)`,
      "",
      totals.streams,
      totals.gross.toFixed(2),
      totals.net.toFixed(2),
      totalRpm.toFixed(2),
      totals.spotify.toFixed(2),
      totals.apple.toFixed(2),
      totals.youtube.toFixed(2),
      totals.jio.toFixed(2),
      totals.amazon.toFixed(2),
      totals.other.toFixed(2),
      ""
    ]);
  }
  return [headers.map(escapeCsvCell).join(","), ...rows.map((row) => row.map(escapeCsvCell).join(","))].join("\n");
}
__name(generateRoyaltyCsv, "generateRoyaltyCsv");
function pdfEscape(str) {
  return String(str || "").replace(/[^\x20-\x7e]/g, " ").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
__name(pdfEscape, "pdfEscape");
function formatInrPlain(amount) {
  return Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}
__name(formatInrPlain, "formatInrPlain");
function generateRoyaltyPdfBytes(records, topTracks, meta) {
  const totals = records.reduce(
    (acc, r) => {
      acc.streams += r.streams || 0;
      acc.gross += r.grossRoyalty || 0;
      acc.net += r.netRoyalty || 0;
      return acc;
    },
    { streams: 0, gross: 0, net: 0 }
  );
  const pagesContent = [];
  let cmds = [];
  let y2 = 780;
  const pushText = /* @__PURE__ */ __name((text, x2, curY, size, bold = false, rgb = "0.06 0.09 0.16") => {
    const font = bold ? "/F2" : "/F1";
    cmds.push(`BT ${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x2} ${curY} Tm (${pdfEscape(text)}) Tj ET`);
  }, "pushText");
  const drawHeader = /* @__PURE__ */ __name(() => {
    cmds = [];
    cmds.push("0.043 0.075 0.161 rg 40 730 515 72 re f");
    pushText("RUDRAATMA MUSIC DISTRIBUTION", 56, 782, 9, true, "0.961 0.620 0.043");
    pushText("Monthly Royalty Earnings Summary", 56, 762, 16, true, "1 1 1");
    pushText(
      `Account: ${meta.artistName} (${meta.artistEmail}) | Period: ${meta.scopeLabel} | Status: ${meta.statusFilter}`,
      56,
      742,
      8.5,
      false,
      "0.58 0.64 0.72"
    );
    y2 = 708;
  }, "drawHeader");
  const nextPageIfNeeded = /* @__PURE__ */ __name((neededHeight) => {
    if (y2 - neededHeight < 65) {
      pagesContent.push(cmds.join("\n"));
      drawHeader();
    }
  }, "nextPageIfNeeded");
  drawHeader();
  pushText(
    `Net Artist Earnings: INR ${formatInrPlain(totals.net)}   |   Gross Pool: INR ${formatInrPlain(totals.gross)}   |   Streams: ${Math.round(totals.streams)}`,
    40,
    y2,
    10,
    true,
    "0.06 0.09 0.16"
  );
  y2 -= 24;
  cmds.push("0.059 0.090 0.165 rg 40 " + (y2 - 4) + " 515 18 re f");
  pushText("Period", 46, y2, 8.5, true, "1 1 1");
  pushText("Statement Ref", 120, y2, 8.5, true, "1 1 1");
  pushText("Status", 235, y2, 8.5, true, "1 1 1");
  pushText("Streams", 310, y2, 8.5, true, "1 1 1");
  pushText("Gross (INR)", 385, y2, 8.5, true, "1 1 1");
  pushText("Net (INR)", 470, y2, 8.5, true, "1 1 1");
  y2 -= 22;
  if (records.length === 0) {
    pushText("No royalty statements match the selected period or status filter.", 46, y2, 9, false, "0.4 0.45 0.52");
    y2 -= 22;
  } else {
    for (const r of records) {
      nextPageIfNeeded(20);
      pushText(r.monthLabel || r.month, 46, y2, 8.5, true);
      pushText(r.statementId || "", 120, y2, 8.5, false);
      pushText(r.status || "Cleared", 235, y2, 8.5, false);
      pushText(String(Math.round(r.streams || 0)), 310, y2, 8.5, false);
      pushText(formatInrPlain(r.grossRoyalty || 0), 385, y2, 8.5, false);
      pushText(formatInrPlain(r.netRoyalty || 0), 470, y2, 8.5, true, "0.02 0.47 0.34");
      y2 -= 18;
    }
  }
  if (topTracks && topTracks.length > 0) {
    y2 -= 12;
    nextPageIfNeeded(40);
    pushText("Catalog Top Tracks Overview", 40, y2, 11, true);
    y2 -= 18;
    for (const trk of topTracks.slice(0, 10)) {
      nextPageIfNeeded(18);
      pushText(`${trk.title} (${trk.topPlatform}) - ${trk.streams} streams - INR ${formatInrPlain(trk.royalties)}`, 46, y2, 8.5);
      y2 -= 16;
    }
  }
  pushText(`Generated UTC: ${meta.generatedAtIso} | Rudraatma Music Distribution`, 40, 42, 7.5, false, "0.45 0.50 0.58");
  pagesContent.push(cmds.join("\n"));
  const objects = [];
  const addObj = /* @__PURE__ */ __name((body) => {
    objects.push(body);
    return objects.length;
  }, "addObj");
  const fontRegularId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontBoldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  const pagesPlaceholderId = addObj("");
  const pageIds = [];
  for (const streamText of pagesContent) {
    const contentId = addObj(`<< /Length ${streamText.length} >>
stream
${streamText}
endstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesPlaceholderId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }
  objects[pagesPlaceholderId - 1] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderId} 0 R >>`);
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj
${objects[i]}
endobj
`;
  }
  const xrefPos = pdf.length;
  pdf += `xref
0 ${objects.length + 1}
0000000000 65535 f 
`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n 
`;
  }
  pdf += `trailer
<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>
startxref
${xrefPos}
%%EOF`;
  return new TextEncoder().encode(pdf);
}
__name(generateRoyaltyPdfBytes, "generateRoyaltyPdfBytes");

// src/lib/aiEngine.ts
async function callGeminiJson(env, sql, params, fetcher = fetch) {
  const apiKey = (env.GEMINI_API_KEY || "").trim();
  const model = (params.model || "gemini-2.5-flash").trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ role: "user", parts: [{ text: params.prompt }] }],
    generationConfig: { temperature: 0.2 }
  };
  if (params.systemInstruction) {
    body.systemInstruction = { parts: [{ text: params.systemInstruction }] };
  }
  const res = await fetcher(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (sql) {
      await dbLogAiUsage(sql, {
        feature: params.feature,
        model,
        actorEmail: params.actorEmail,
        entityId: params.entityId,
        success: false
      }).catch(() => {
      });
    }
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = await res.json();
  const text = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
  const usage = data?.usageMetadata || {};
  const totalTokens = Number(usage.totalTokenCount || 0);
  const promptTokens = Number(usage.promptTokenCount || 0);
  const completionTokens = Number(usage.candidatesTokenCount || 0);
  const estimatedCostUsd = promptTokens * 15e-8 + completionTokens * 6e-7;
  if (sql) {
    await dbLogAiUsage(sql, {
      feature: params.feature,
      model,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd,
      actorEmail: params.actorEmail,
      entityId: params.entityId,
      success: true
    }).catch(() => {
    });
  }
  let parsedJson;
  const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    const match2 = cleaned.match(/\{[\s\S]*\}/);
    if (match2) {
      try {
        parsedJson = JSON.parse(match2[0]);
      } catch {
        parsedJson = void 0;
      }
    }
  }
  return { text, parsedJson, model, tokens: totalTokens };
}
__name(callGeminiJson, "callGeminiJson");
function deterministicComplianceEvaluation(release, duplicateMatches) {
  const findings = [];
  let metadataScore = 100;
  let audioScore = 100;
  let artworkScore = 100;
  let riskScore = 8;
  if (!release.title || release.title.trim().length < 2) {
    metadataScore -= 30;
    riskScore += 20;
    findings.push({ category: "metadata", severity: "critical", title: "Missing Release Title", description: "Release title is empty or invalid.", field: "title" });
  }
  if (!release.artist || release.artist.trim().length < 2) {
    metadataScore -= 25;
    riskScore += 18;
    findings.push({ category: "metadata", severity: "critical", title: "Missing Primary Artist", description: "Primary artist name is required.", field: "artist" });
  }
  if (!release.primaryGenre) {
    metadataScore -= 15;
    riskScore += 8;
    findings.push({ category: "metadata", severity: "warning", title: "Primary Genre Missing", description: "Select a standard DSP primary genre.", field: "primaryGenre" });
  }
  if (!release.copyrightOwner || !release.recordingOwner) {
    metadataScore -= 15;
    riskScore += 12;
    findings.push({ category: "copyright", severity: "warning", title: "Incomplete C/P Line Ownership", description: "Copyright and recording owner fields are required.", field: "copyrightOwner" });
  }
  if (!release.artworkUrl) {
    artworkScore -= 50;
    riskScore += 25;
    findings.push({ category: "artwork", severity: "critical", title: "Missing Cover Artwork", description: "Upload square 3000x3000px JPG/PNG cover artwork.", field: "artworkUrl" });
  }
  if (!release.tracks || release.tracks.length === 0) {
    audioScore -= 60;
    riskScore += 35;
    findings.push({ category: "audio", severity: "critical", title: "No Audio Tracks Attached", description: "At least 1 track with WAV/FLAC audio is required.", field: "tracks" });
  } else {
    for (const t of release.tracks) {
      if (!t.audioFileUrl) {
        audioScore -= 30;
        riskScore += 20;
        findings.push({
          category: "audio",
          severity: "critical",
          title: `Track ${t.trackNumber} Missing Audio File`,
          description: `Track "${t.title}" has no uploaded audio file URL.`
        });
      }
      if (!t.composer || !t.lyricist) {
        metadataScore -= 10;
        riskScore += 6;
        findings.push({
          category: "metadata",
          severity: "info",
          title: `Track ${t.trackNumber} Credits Incomplete`,
          description: `Composer/lyricist credit missing on "${t.title}".`
        });
      }
    }
  }
  let copyrightStatus = "clear";
  if (duplicateMatches.length > 0) {
    riskScore += 42;
    copyrightStatus = "possible_match";
    for (const dup of duplicateMatches) {
      findings.push({
        category: "duplicate",
        severity: "warning",
        title: `Internal Duplicate Detected on Track ${dup.trackNumber}`,
        description: `Matches existing release ${dup.matchedReleaseId} ("${dup.title}").`
      });
    }
  }
  if (release.aiContentDeclaration === "Entirely AI") {
    riskScore += 12;
    findings.push({
      category: "policy",
      severity: "info",
      title: "AI Content Disclosure Recorded",
      description: "Release declared as Entirely AI; manual DSP policy check advised."
    });
  }
  if (!release.rightsConfirmed) {
    riskScore += 35;
    copyrightStatus = "high_risk";
    findings.push({
      category: "copyright",
      severity: "critical",
      title: "Distribution Rights Not Confirmed",
      description: "Artist has not confirmed distribution rights ownership."
    });
  }
  return {
    metadataScore: Math.max(0, Math.min(100, metadataScore)),
    audioComplianceScore: Math.max(0, Math.min(100, audioScore)),
    artworkComplianceScore: Math.max(0, Math.min(100, artworkScore)),
    riskScore: Math.max(0, Math.min(100, riskScore)),
    copyrightStatus,
    findings
  };
}
__name(deterministicComplianceEvaluation, "deterministicComplianceEvaluation");
async function runAiCompliancePipeline(env, sql, params, fetcher = fetch) {
  const { release, userId, triggerType = "initial" } = params;
  const settings = await dbGetAiSettings(sql);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const jobId = `aijob_${Date.now()}_${randomHex(3)}`;
  const job = {
    id: jobId,
    releaseId: release.id,
    userId,
    status: "processing",
    triggerType,
    attempts: 1,
    maxAttempts: settings.maxRetries || 3,
    createdAt: nowIso,
    startedAt: nowIso
  };
  await dbSaveAiJob(sql, job);
  const existingFps = await dbListAudioFingerprints(sql);
  const dupMatches = [];
  for (const track of release.tracks || []) {
    const fpSource = `${track.title.toLowerCase().trim()}|${track.isrc || ""}|${track.audioFileName || ""}|${track.audioFileSize || 0}`;
    const fpHash = await sha256Hex(fpSource);
    const fpId = `fp_${release.id}_${track.trackNumber}_${randomHex(3)}`;
    await dbSaveAudioFingerprint(sql, {
      id: fpId,
      releaseId: release.id,
      trackNumber: track.trackNumber,
      trackTitle: track.title,
      userId,
      durationSeconds: track.audioQuality?.duration || 0,
      fingerprint: fpHash,
      fingerprintHash: fpHash,
      fileSizeBytes: track.audioFileSize || 0
    });
    const match2 = existingFps.find(
      (f) => f.releaseId !== release.id && f.fingerprintHash === fpHash
    );
    if (match2) {
      dupMatches.push({ trackNumber: track.trackNumber, matchedReleaseId: match2.releaseId, title: match2.trackTitle });
      await dbSaveAcoustIdMatch(sql, {
        id: `acm_${Date.now()}_${track.trackNumber}`,
        releaseId: release.id,
        trackNumber: track.trackNumber,
        fingerprintId: fpId,
        acoustidScore: 1,
        isDuplicateInternal: true,
        matchedInternalReleaseId: match2.releaseId,
        matchedTitle: match2.trackTitle,
        status: "duplicate_internal"
      });
    } else {
      await dbSaveAcoustIdMatch(sql, {
        id: `acm_${Date.now()}_${track.trackNumber}`,
        releaseId: release.id,
        trackNumber: track.trackNumber,
        fingerprintId: fpId,
        acoustidScore: 0,
        isDuplicateInternal: false,
        status: "clear"
      });
    }
  }
  const baseEval = deterministicComplianceEvaluation(release, dupMatches);
  let modelUsed = "deterministic-policy-engine-v1";
  let summary = `Automated compliance check scored risk ${baseEval.riskScore}/100 (Metadata ${baseEval.metadataScore}%, Audio ${baseEval.audioComplianceScore}%, Artwork ${baseEval.artworkComplianceScore}%).`;
  let rawAiOutput = null;
  if (env.GEMINI_API_KEY?.trim() && settings.aiAutoReviewEnabled) {
    try {
      const prompt = `Audit this music distribution release metadata and return strict JSON { "summary": string, "riskDelta": number, "extraFindings": [{"category": "metadata"|"copyright"|"policy", "severity": "info"|"warning"|"critical", "title": string, "description": string}] }:
Title: ${release.title}
Primary Artist: ${release.artist}
Label: ${release.label}
Genre: ${release.primaryGenre}
AI Content: ${release.aiContentDeclaration || "No AI"}
Tracks: ${JSON.stringify((release.tracks || []).map((t) => ({ title: t.title, isrc: t.isrc, explicit: t.explicit, composer: t.composer, lyricist: t.lyricist })))}`;
      const ai2 = await callGeminiJson(
        env,
        sql,
        { model: settings.geminiModel, prompt, feature: "release_compliance_review", entityId: release.id },
        fetcher
      );
      modelUsed = ai2.model;
      rawAiOutput = ai2.parsedJson || { rawText: ai2.text };
      if (ai2.parsedJson?.summary) summary = String(ai2.parsedJson.summary);
      if (Array.isArray(ai2.parsedJson?.extraFindings)) {
        for (const f of ai2.parsedJson.extraFindings.slice(0, 5)) {
          if (f?.title && f?.description) {
            baseEval.findings.push({
              category: f.category || "metadata",
              severity: f.severity || "info",
              title: String(f.title),
              description: String(f.description)
            });
          }
        }
      }
      if (typeof ai2.parsedJson?.riskDelta === "number") {
        baseEval.riskScore = Math.max(0, Math.min(100, baseEval.riskScore + Math.round(ai2.parsedJson.riskDelta)));
      }
    } catch {
    }
  }
  let decision = "manual_review_required";
  let recommendedAction = "Manual administrator review required.";
  if (!settings.aiAutoReviewEnabled) {
    decision = "manual_review_required";
  } else if (baseEval.riskScore <= settings.autoApproveThreshold && baseEval.copyrightStatus === "clear") {
    decision = "auto_approved";
    recommendedAction = "Eligible for automatic approval and distribution.";
  } else if (baseEval.riskScore >= settings.autoRejectThreshold) {
    decision = "rejected";
    recommendedAction = "High compliance risk; reject or request substantial corrections.";
  } else {
    decision = "flagged_for_review";
    recommendedAction = "Flagged for human compliance officer review.";
  }
  const result = {
    id: `aires_${Date.now()}_${randomHex(3)}`,
    jobId,
    releaseId: release.id,
    userId,
    decision,
    riskScore: baseEval.riskScore,
    summary,
    findings: baseEval.findings,
    copyrightStatus: baseEval.copyrightStatus,
    metadataScore: baseEval.metadataScore,
    audioComplianceScore: baseEval.audioComplianceScore,
    artworkComplianceScore: baseEval.artworkComplianceScore,
    recommendedAction,
    modelUsed,
    rawAiOutput,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  job.status = "completed";
  job.completedAt = result.createdAt;
  await Promise.all([
    dbSaveAiJob(sql, job),
    dbSaveAiResult(sql, result),
    dbSaveComplianceReport(sql, {
      id: `rep_${Date.now()}`,
      releaseId: release.id,
      userId,
      reportVersion: 1,
      overallStatus: decision,
      metadataAudit: { score: result.metadataScore, title: release.title, artist: release.artist },
      audioAudit: { score: result.audioComplianceScore, trackCount: release.tracks?.length || 0, nativeFfmpegAvailable: false },
      artworkAudit: { score: result.artworkComplianceScore, hasArtwork: Boolean(release.artworkUrl) },
      duplicateAudit: { duplicateMatches: dupMatches },
      copyrightAudit: { status: result.copyrightStatus, rightsConfirmed: release.rightsConfirmed },
      generatedAt: result.createdAt
    }),
    dbSaveAiAuditLog(sql, {
      id: `aiaud_${Date.now()}`,
      releaseId: release.id,
      jobId,
      actor: modelUsed,
      eventType: "AI_REVIEW_COMPLETED",
      message: `Decision=${decision}, Risk=${result.riskScore}`,
      metadata: { decision, riskScore: result.riskScore }
    })
  ]);
  const owner = await dbGetUserById(sql, userId);
  if (owner && settings.aiAutoReviewEnabled && (decision === "auto_approved" || decision === "rejected")) {
    const dash = await dbGetDashboard(sql, owner);
    const targetRel = dash.releases.find((r) => r.id === release.id);
    if (targetRel && (targetRel.status === "Submitted" || targetRel.status === "Under Review")) {
      const prev = targetRel.status;
      targetRel.status = decision === "auto_approved" ? "Approved" : "Rejected";
      targetRel.lastReviewedAt = result.createdAt;
      targetRel.adminReviewNotes = result.summary;
      if (decision === "rejected") targetRel.adminRejectReason = result.summary;
      await dbSaveDashboard(sql, owner.id, dash);
      await dbSaveReviewHistory(sql, {
        id: `revh_${Date.now()}`,
        releaseId: targetRel.id,
        userId: owner.id,
        actorType: "ai_engine",
        actorEmail: modelUsed,
        previousStatus: prev,
        newStatus: targetRel.status,
        action: decision === "auto_approved" ? "AUTO_APPROVED" : "AUTO_REJECTED",
        reason: result.summary
      });
      const notif = {
        id: `notif_${Date.now()}_${randomHex(2)}`,
        recipient_user_id: owner.id,
        release_id: targetRel.id,
        notification_type: decision === "auto_approved" ? "approved" : "rejected",
        title: decision === "auto_approved" ? `Release Approved: ${targetRel.title}` : `Release Rejected: ${targetRel.title}`,
        message: result.summary,
        admin_reason: decision === "rejected" ? result.summary : void 0,
        release_title: targetRel.title,
        artist_name: targetRel.artist,
        artwork_url: targetRel.artworkUrl,
        created_at: result.createdAt,
        expires_at: Date.now() + 48 * 3600 * 1e3
      };
      await dbSaveNotification(sql, notif);
    }
  }
  return { job, result };
}
__name(runAiCompliancePipeline, "runAiCompliancePipeline");
async function findReleaseOwnerAcrossDashboards(sql, releaseId) {
  const all = await dbListDashboards(sql);
  for (const row of all) {
    const rel = (row.data?.releases || []).find((r) => r.id === releaseId);
    if (rel) {
      return { userId: row.userId, dashboard: row.data, release: rel };
    }
  }
  return null;
}
__name(findReleaseOwnerAcrossDashboards, "findReleaseOwnerAcrossDashboards");

// src/routes/dashboard.ts
var dashboardRoutes = new Hono3();
function getExtLower(filename) {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}
__name(getExtLower, "getExtLower");
function generateValidUpc(seed) {
  const base = "89050" + String(seed).slice(-6).padStart(6, "0");
  let odd = 0, even = 0;
  for (let i = 0; i < 11; i++) {
    const d2 = parseInt(base[i], 10);
    if (i % 2 === 0) odd += d2;
    else even += d2;
  }
  const check = (10 - (odd * 3 + even) % 10) % 10;
  return base + String(check);
}
__name(generateValidUpc, "generateValidUpc");
dashboardRoutes.get("/api/dashboard/data", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const [dashboard, orders, realFinance] = await Promise.all([
    dbGetDashboard(sql, user),
    dbListOrders(sql, user.id),
    computeRealFinancialSummary(sql, user.id)
  ]);
  if (!realFinance.dataUnavailable) {
    dashboard.balance = realFinance.clearedBalance;
    dashboard.lastPayout = realFinance.lastPayout;
    dashboard.monthlyRoyalties = realFinance.monthlyRoyalties;
    dashboard.dspBreakdown = realFinance.dspBreakdown;
    dashboard.transactions = realFinance.transactions;
  }
  const hasPaidOrder = orders.some((o) => o.status === "paid");
  const uploadEligibility = evaluateReleaseUploadEligibility(user, dashboard, hasPaidOrder);
  return c.json({
    success: true,
    user: sanitizeUserForClient(user),
    dashboard,
    uploadEligibility,
    financialSummary: realFinance
  });
});
dashboardRoutes.post("/api/dashboard/upload/audio", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = formData?.get("audio") || formData?.get("file");
  const file = rawFile && typeof rawFile !== "string" && typeof rawFile.arrayBuffer === "function" ? rawFile : null;
  if (!file) {
    return c.json({ error: "No audio file uploaded." }, 400);
  }
  const ext = getExtLower(file.name);
  const allowedExts = [".wav", ".flac", ".mp3"];
  const allowedMimes = ["audio/wav", "audio/x-wav", "audio/wave", "audio/flac", "audio/x-flac", "audio/mpeg", "audio/mp3"];
  if (!allowedExts.includes(ext) && !allowedMimes.includes(file.type)) {
    return c.json({ error: "Invalid audio file format. Only WAV, FLAC, and MP3 files are permitted." }, 400);
  }
  if (file.size > 150 * 1024 * 1024) {
    return c.json({ error: "Audio file exceeds 150MB upload limit." }, 400);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const stored = await saveUploadedMedia(
      c.env,
      c.get("sql"),
      {
        userId: user.id,
        category: "audio",
        originalName: file.name || `audio${ext || ".wav"}`,
        mimeType: file.type || "audio/wav",
        bytes
      },
      c.get("fetcher")
    );
    return c.json({
      success: true,
      fileId: stored.id,
      fileName: stored.fileName,
      fileUrl: stored.fileUrl,
      size: stored.size,
      mimeType: stored.mimeType,
      storageProvider: stored.storageProvider,
      audioQuality: {
        format: ext.replace(".", "").toUpperCase() || "WAV",
        isCompliant: true,
        issues: []
      }
    });
  } catch (err) {
    return c.json({ error: err?.message || "Failed to store uploaded audio." }, 500);
  }
});
async function handleImageUpload(c) {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const formData = await c.req.raw.formData().catch(() => null);
  const file = formData?.get("artwork") || formData?.get("image") || formData?.get("file");
  if (!file || !(file instanceof File)) {
    return c.json({ error: "No image file uploaded." }, 400);
  }
  const ext = getExtLower(file.name);
  const allowedExts = [".jpg", ".jpeg", ".png", ".webp"];
  const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedExts.includes(ext) || !allowedMimes.includes(file.type)) {
    return c.json({ error: "Invalid image format. Only high-resolution JPG, PNG, or WEBP images are accepted." }, 400);
  }
  if (file.size > 25 * 1024 * 1024) {
    return c.json({ error: "Image exceeds 25MB limit." }, 400);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!validateImageMagicBytes(bytes, ext)) {
    return c.json({ error: "Uploaded file failed image signature validation." }, 400);
  }
  const stored = await saveUploadedMedia(
    c.env,
    c.get("sql"),
    {
      userId: user.id,
      category: "artwork",
      originalName: file.name || `artwork${ext}`,
      mimeType: file.type,
      bytes
    },
    c.get("fetcher")
  );
  return c.json({
    success: true,
    fileId: stored.id,
    fileName: stored.fileName,
    fileUrl: stored.fileUrl,
    imageUrl: stored.fileUrl,
    size: stored.size,
    storageProvider: stored.storageProvider
  });
}
__name(handleImageUpload, "handleImageUpload");
dashboardRoutes.post("/api/dashboard/upload/artwork", handleImageUpload);
dashboardRoutes.post("/api/dashboard/upload/artist-image", handleImageUpload);
dashboardRoutes.get("/api/media/:fileId", async (c) => {
  const fileId = (c.req.param("fileId") || "").trim();
  if (!fileId || !/^[a-zA-Z0-9._-]+$/.test(fileId)) {
    return c.json({ error: "Invalid media identifier." }, 400);
  }
  if (fileId.startsWith("kyc-") || fileId.startsWith("evidence-")) {
    return c.json({ error: "Direct public access to private documents is forbidden." }, 403);
  }
  const stored = await getStoredMedia(c.env, c.get("sql"), fileId, c.get("fetcher"));
  if (!stored) return c.json({ error: "Media file not found." }, 404);
  if (stored.category === "kyc" || stored.category === "evidence") {
    return c.json({ error: "Direct public access to private documents is forbidden." }, 403);
  }
  return new Response(stored.bytes, {
    status: 200,
    headers: {
      "Content-Type": stored.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(stored.originalName)}"`,
      "Cache-Control": "public, max-age=31536000, immutable"
    }
  });
});
dashboardRoutes.get("/api/dashboard/releases/:id", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const dashboard = await dbGetDashboard(c.get("sql"), user);
  const rel = dashboard.releases.find((r) => r.id === c.req.param("id"));
  if (!rel) return c.json({ error: "Release not found." }, 404);
  return c.json({ success: true, release: rel });
});
dashboardRoutes.post("/api/dashboard/releases", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const statusInput = body.saveAsDraft ? "Draft" : body.status || "Under Review";
  const isDraft = statusInput === "Draft";
  const [dashboard, orders] = await Promise.all([dbGetDashboard(sql, user), dbListOrders(sql, user.id)]);
  if (body.clientSubmissionToken) {
    const existingDup = dashboard.releases.find((r) => r.clientSubmissionToken === body.clientSubmissionToken);
    if (existingDup) {
      return c.json({ success: true, release: existingDup, duplicatePrevented: true });
    }
  }
  if (!isDraft) {
    const hasPaidOrder = orders.some((o) => o.status === "paid");
    const eligibility = evaluateReleaseUploadEligibility(user, dashboard, hasPaidOrder);
    if (!eligibility.eligible) {
      return c.json({ error: eligibility.reason || "Active plan required to submit releases.", code: eligibility.code }, 403);
    }
    if (!body.title || !body.artist || !body.primaryGenre) {
      return c.json({ error: "Release title, primary artist, and primary genre are required." }, 400);
    }
    if (!Array.isArray(body.tracks) || body.tracks.length === 0) {
      return c.json({ error: "At least one track is required before submitting." }, 400);
    }
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const relNum = dashboard.releases.length + 101;
  const newRelease = {
    id: `rel-${Date.now().toString().slice(-6)}-${randomHex(2)}`,
    userId: user.id,
    title: String(body.title || "Untitled Draft").trim(),
    version: body.version,
    aiContentDeclaration: body.aiContentDeclaration || "No AI",
    artist: String(body.artist || user.fullName).trim(),
    featuredArtists: body.featuredArtists,
    isVariousArtists: Boolean(body.isVariousArtists),
    label: String(body.label || "Rudraatma Independent").trim(),
    upc: body.upc?.trim() || generateValidUpc(Date.now() + relNum),
    catalogNumber: body.catalogNumber || `RAD-${relNum}`,
    type: body.type || (Array.isArray(body.tracks) && body.tracks.length > 6 ? "Album" : Array.isArray(body.tracks) && body.tracks.length > 1 ? "EP" : "Single"),
    status: isDraft ? "Draft" : "Under Review",
    language: body.language || "Hindi",
    primaryGenre: body.primaryGenre || "Pop",
    secondaryGenre: body.secondaryGenre,
    releaseDate: body.releaseDate || nowIso.split("T")[0],
    originalReleaseDate: body.originalReleaseDate,
    digitalReleaseDate: body.digitalReleaseDate,
    preOrderDate: body.preOrderDate,
    timeZone: body.timeZone,
    distributionPlatforms: Array.isArray(body.distributionPlatforms) ? body.distributionPlatforms : void 0,
    productionYear: Number(body.productionYear) || (/* @__PURE__ */ new Date()).getFullYear(),
    pLine: body.pLine,
    cLine: body.cLine,
    artistDetails: body.artistDetails,
    tracks: (Array.isArray(body.tracks) ? body.tracks : []).map((t, i) => ({
      ...t,
      trackNumber: t.trackNumber || i + 1,
      isrc: t.isrc?.trim() || `INRDR${String((/* @__PURE__ */ new Date()).getFullYear()).slice(-2)}${String((Date.now() + i) % 1e5).padStart(5, "0")}`
    })),
    artworkUrl: body.artworkUrl,
    lyrics: body.lyrics,
    lyricsFileUrl: body.lyricsFileUrl,
    rightsDeclarations: body.rightsDeclarations,
    copyrightOwner: body.copyrightOwner || user.fullName,
    copyrightYear: Number(body.copyrightYear) || (/* @__PURE__ */ new Date()).getFullYear(),
    recordingOwner: body.recordingOwner || body.label || user.fullName,
    territories: body.territories || "Worldwide",
    rightsConfirmed: Boolean(body.rightsConfirmed),
    submittedAt: nowIso,
    updatedAt: nowIso,
    clientSubmissionToken: body.clientSubmissionToken
  };
  dashboard.releases.unshift(newRelease);
  await dbSaveDashboard(sql, user.id, dashboard);
  if (!isDraft) {
    await dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}`,
      releaseId: newRelease.id,
      userId: user.id,
      actorType: "artist",
      actorEmail: user.email,
      previousStatus: "Draft",
      newStatus: newRelease.status,
      action: "SUBMITTED_FOR_REVIEW"
    });
    await runAiCompliancePipeline(c.env, sql, { release: newRelease, userId: user.id, triggerType: "initial" }, c.get("fetcher")).catch(
      () => null
    );
  }
  return c.json({ success: true, release: newRelease });
});
dashboardRoutes.put("/api/dashboard/releases/:id", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const idx = dashboard.releases.findIndex((r) => r.id === c.req.param("id"));
  if (idx < 0) return c.json({ error: "Release not found." }, 404);
  const existing = dashboard.releases[idx];
  const body = await parseJsonBody(c);
  const wantsSubmit = body.saveAsDraft === false || body.status === "Submitted" || body.status === "Under Review";
  if (wantsSubmit && existing.status === "Draft") {
    const orders = await dbListOrders(sql, user.id);
    const eligibility = evaluateReleaseUploadEligibility(
      user,
      dashboard,
      orders.some((o) => o.status === "paid")
    );
    if (!eligibility.eligible) {
      return c.json({ error: eligibility.reason || "Active plan required to submit releases.", code: eligibility.code }, 403);
    }
  }
  const updated = {
    ...existing,
    ...body,
    id: existing.id,
    userId: user.id,
    status: wantsSubmit ? "Under Review" : body.saveAsDraft ? "Draft" : existing.status,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  dashboard.releases[idx] = updated;
  await dbSaveDashboard(sql, user.id, dashboard);
  if (wantsSubmit) {
    await runAiCompliancePipeline(c.env, sql, { release: updated, userId: user.id, triggerType: "resubmission" }, c.get("fetcher")).catch(
      () => null
    );
  }
  return c.json({ success: true, release: updated });
});
dashboardRoutes.delete("/api/dashboard/releases/:id", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const target = dashboard.releases.find((r) => r.id === c.req.param("id"));
  if (!target) return c.json({ error: "Release not found." }, 404);
  if (target.status !== "Draft" && target.status !== "Rejected") {
    return c.json({ error: "Only Draft or Rejected releases can be deleted. Submit a takedown request for live releases." }, 400);
  }
  dashboard.releases = dashboard.releases.filter((r) => r.id !== target.id);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, message: "Release removed from catalog." });
});
dashboardRoutes.post("/api/dashboard/labels", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const { name, code } = await parseJsonBody(c);
  if (!name?.trim()) return c.json({ error: "Label name is required." }, 400);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const newLabel = {
    id: "lbl-" + (dashboard.labels.length + 101),
    name: name.trim(),
    code: code?.trim() || name.trim().slice(0, 3).toUpperCase() + "-" + String(dashboard.labels.length + 1).padStart(2, "0"),
    status: "Approved",
    catalogCount: 0,
    date: (/* @__PURE__ */ new Date()).toISOString().split("T")[0]
  };
  dashboard.labels.unshift(newLabel);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, label: newLabel });
});
dashboardRoutes.post("/api/dashboard/artists", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const { name, primaryGenre, spotifyId, appleMusicId } = await parseJsonBody(c);
  if (!name?.trim()) return c.json({ error: "Artist name is required." }, 400);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const artist = {
    id: "art-" + (dashboard.artists.length + 1),
    name: name.trim(),
    primaryGenre: primaryGenre || "Independent",
    spotifyId,
    appleMusicId,
    releasesCount: 0
  };
  dashboard.artists.push(artist);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, artist });
});
dashboardRoutes.post("/api/dashboard/support", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const { subject, category, priority, message } = await parseJsonBody(c);
  if (!subject || !message) return c.json({ error: "Subject and message are required." }, 400);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const ticket = {
    id: "TKT-" + String(Math.floor(1e3 + Math.random() * 9e3)),
    subject: subject.trim(),
    category: category || "General Support",
    priority: priority || "Medium",
    status: "Open",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    messages: [{ sender: user.fullName, text: message.trim(), time: (/* @__PURE__ */ new Date()).toISOString() }]
  };
  dashboard.tickets.unshift(ticket);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, ticket });
});
dashboardRoutes.get("/api/dashboard/smart-links", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const dashboard = await dbGetDashboard(c.get("sql"), user);
  return c.json({ success: true, smartLinks: dashboard.smartLinks || [] });
});
dashboardRoutes.post("/api/dashboard/smart-links", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const body = await parseJsonBody(c);
  if (!body.title || !body.slug) {
    return c.json({ error: "Title and vanity slug are required." }, 400);
  }
  const cleanSlug = String(body.slug).trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const newLink = {
    id: "sml-" + Date.now().toString().slice(-6),
    title: String(body.title).trim(),
    artist: String(body.artist || user.fullName).trim(),
    slug: cleanSlug,
    clicks: 0,
    coverUrl: body.coverUrl,
    previewAudioUrl: body.previewAudioUrl,
    releaseDate: body.releaseDate,
    description: body.description,
    genre: body.genre,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    stores: body.stores || {}
  };
  dashboard.smartLinks.unshift(newLink);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, smartLink: newLink });
});
dashboardRoutes.put("/api/dashboard/smart-links/:id", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const idx = dashboard.smartLinks.findIndex((l) => l.id === c.req.param("id"));
  if (idx < 0) return c.json({ error: "Smart link not found." }, 404);
  const body = await parseJsonBody(c);
  dashboard.smartLinks[idx] = { ...dashboard.smartLinks[idx], ...body, id: dashboard.smartLinks[idx].id };
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, smartLink: dashboard.smartLinks[idx] });
});
dashboardRoutes.delete("/api/dashboard/smart-links/:id", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const next = dashboard.smartLinks.filter((l) => l.id !== c.req.param("id"));
  if (next.length === dashboard.smartLinks.length) return c.json({ error: "Smart link not found." }, 404);
  dashboard.smartLinks = next;
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true });
});
dashboardRoutes.get("/api/public/smart-link/:slug", async (c) => {
  const slug = c.req.param("slug").trim().toLowerCase();
  const all = await dbListDashboards(c.get("sql"));
  for (const row of all) {
    const found = (row.data?.smartLinks || []).find((l) => l.slug.toLowerCase() === slug);
    if (found) return c.json({ success: true, smartLink: found });
  }
  return c.json({ error: "Release landing page not found." }, 404);
});
dashboardRoutes.post("/api/public/smart-link/:slug/click", async (c) => {
  const slug = c.req.param("slug").trim().toLowerCase();
  const { platform } = await parseJsonBody(c);
  const sql = c.get("sql");
  const all = await dbListDashboards(sql);
  for (const row of all) {
    const found = (row.data?.smartLinks || []).find((l) => l.slug.toLowerCase() === slug);
    if (found) {
      found.clicks = (found.clicks || 0) + 1;
      await dbSaveDashboard(sql, row.userId, row.data);
      return c.json({ success: true, clicks: found.clicks, platform });
    }
  }
  return c.json({ success: true, clicks: 1 });
});
dashboardRoutes.post("/api/dashboard/other-requests", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const { type, details } = await parseJsonBody(c);
  if (!type || !details) return c.json({ error: "Request type and details are required." }, 400);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const newReq = {
    id: "req-" + (dashboard.requests.length + 801),
    type,
    details: details.trim(),
    status: "Pending",
    date: (/* @__PURE__ */ new Date()).toISOString().split("T")[0]
  };
  dashboard.requests.unshift(newReq);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, request: newReq });
});
dashboardRoutes.post("/api/dashboard/payout", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const summary = await computeRealFinancialSummary(sql, user.id);
  if (summary.dataUnavailable) {
    return c.json({ error: "Data Unavailable: Financial ledger offline.", dataUnavailable: true }, 503);
  }
  const { amount, method, details } = await parseJsonBody(c);
  const payoutAmount = Number(amount);
  if (!Number.isFinite(payoutAmount) || payoutAmount < 100) {
    return c.json({ error: "Minimum payout threshold is \u20B9100.00." }, 400);
  }
  if (payoutAmount > summary.clearedBalance) {
    return c.json({ error: "Requested payout exceeds cleared available balance." }, 400);
  }
  const refCode = "PAY-" + Math.floor(1e5 + Math.random() * 9e5);
  const payoutId = "po_" + Date.now() + "_" + randomHex(2);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  await dbSavePayoutRequest(sql, {
    id: payoutId,
    userId: user.id,
    amountINR: payoutAmount,
    method: String(method || "Bank Transfer (IMPS)"),
    details: String(details || "").trim(),
    reference: refCode,
    status: "Pending",
    createdAt: nowIso
  });
  await dbSaveLedgerEntry(sql, {
    id: "led_po_" + Date.now().toString().slice(-6),
    userId: user.id,
    entryType: "PAYOUT_PENDING",
    amountINR: payoutAmount,
    status: "PENDING",
    referenceId: refCode,
    description: `Payout Request (${method || "Bank Transfer"}) - ${details || "Pending Settlement"}`,
    source: "artist_payout_request",
    createdBy: user.email,
    createdAt: nowIso
  });
  const updatedSummary = await computeRealFinancialSummary(sql, user.id);
  const dashboard = await dbGetDashboard(sql, user);
  dashboard.balance = updatedSummary.clearedBalance;
  dashboard.lastPayout = updatedSummary.lastPayout;
  dashboard.transactions = updatedSummary.transactions;
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({
    success: true,
    transaction: {
      id: payoutId,
      type: "Payout",
      amount: payoutAmount,
      description: `Payout Request (${method || "Bank Transfer"}) - ${details || "Pending Settlement"}`,
      status: "Processing",
      reference: refCode,
      date: nowIso.split("T")[0]
    },
    newBalance: updatedSummary.clearedBalance,
    lastPayout: updatedSummary.lastPayout
  });
});
dashboardRoutes.get("/api/dashboard/royalties/export", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const rawFormat = String(c.req.query("format") || "csv").trim().toLowerCase();
  if (rawFormat !== "csv" && rawFormat !== "pdf") {
    return c.json({ error: "Unsupported export format. Allowed formats: csv, pdf." }, 400);
  }
  const sql = c.get("sql");
  const [dashboard, realFinance] = await Promise.all([dbGetDashboard(sql, user), computeRealFinancialSummary(sql, user.id)]);
  if (realFinance.dataUnavailable) {
    return c.json({ error: "Data Unavailable: Unable to query verified royalty statements.", dataUnavailable: true }, 503);
  }
  const targetMonth = (c.req.query("month") || "").trim();
  const fromMonth = (c.req.query("fromMonth") || "").trim();
  const toMonth = (c.req.query("toMonth") || "").trim();
  const statusFilter = (c.req.query("status") || "All").trim();
  const records = filterMonthlyRoyalties(realFinance.monthlyRoyalties || [], {
    month: targetMonth || void 0,
    fromMonth: fromMonth || void 0,
    toMonth: toMonth || void 0,
    status: statusFilter || void 0
  });
  const scopeSlug = (targetMonth || (fromMonth || toMonth ? `${fromMonth || "Start"}_to_${toMonth || "Latest"}` : "All_Time")).replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  if (rawFormat === "pdf") {
    const scopeLabel = targetMonth || (fromMonth || toMonth ? `${fromMonth || "Start"} to ${toMonth || "Latest"}` : "All Available Cycles");
    const pdfBytes = generateRoyaltyPdfBytes(records, dashboard.topTracks || [], {
      artistName: user.fullName || "Artist Account",
      artistEmail: user.email,
      scopeLabel,
      statusFilter: statusFilter || "All",
      generatedAtIso: (/* @__PURE__ */ new Date()).toISOString()
    });
    return new Response(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Rudraatma_Royalty_Summary_${scopeSlug}.pdf"`
      }
    });
  }
  const csv = generateRoyaltyCsv(records);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="Rudraatma_Royalty_Statement_${scopeSlug}.csv"`
    }
  });
});
dashboardRoutes.get("/api/dashboard/royalties/forecast", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const realFinance = await computeRealFinancialSummary(c.get("sql"), user.id);
  if (realFinance.dataUnavailable) {
    return c.json({ error: "Data Unavailable: Unable to query verified royalty statements.", dataUnavailable: true }, 503);
  }
  const rawModel = c.req.query("model") || "";
  const modelType = rawModel === "holt_winters" || rawModel === "linear_regression" || rawModel === "polynomial" ? rawModel : "ensemble";
  const rawScenario = c.req.query("scenario") || "";
  const scenario = rawScenario === "conservative" || rawScenario === "optimistic" ? rawScenario : "baseline";
  const conf = Number(c.req.query("confidenceLevel"));
  const confidenceLevel = conf === 80 ? 80 : conf === 95 ? 95 : 90;
  const plannedReleases = Math.max(0, Math.min(4, Number(c.req.query("plannedReleases")) || 0));
  const playlistTraction = c.req.query("playlistTraction") === "true" || c.req.query("playlistPlacements") === "1";
  const forecast = generateRoyaltyForecast(realFinance.monthlyRoyalties || [], {
    modelType,
    scenario,
    confidenceLevel,
    plannedReleases,
    playlistTraction
  });
  return c.json({ success: true, forecast });
});
dashboardRoutes.get("/api/dashboard/royalties/forecast/export", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const realFinance = await computeRealFinancialSummary(c.get("sql"), user.id);
  const rawModel = c.req.query("model") || "";
  const modelType = rawModel === "holt_winters" || rawModel === "linear_regression" || rawModel === "polynomial" ? rawModel : "ensemble";
  const rawScenario = c.req.query("scenario") || "";
  const scenario = rawScenario === "conservative" || rawScenario === "optimistic" ? rawScenario : "baseline";
  const forecast = generateRoyaltyForecast(realFinance.monthlyRoyalties || [], { modelType, scenario, confidenceLevel: 95 });
  const headers = [
    "Month",
    "Cycle Label",
    "Record Type",
    "Status / Model",
    "Projected / Actual Net Royalty (INR)",
    "Lower Bound (95% CI)",
    "Upper Bound (95% CI)",
    "Projected Streams"
  ];
  const rows = forecast.combinedChartData.map((pt2) => [
    pt2.month,
    pt2.monthLabel,
    pt2.isForecast ? "Forecast (ML Projections)" : "Historical Actuals",
    pt2.isForecast ? `${modelType.toUpperCase()} (${scenario})` : pt2.status || "Verified",
    (pt2.isForecast ? pt2.forecastNet : pt2.actualNet || 0)?.toFixed(2),
    pt2.lowerBound !== void 0 ? pt2.lowerBound.toFixed(2) : "N/A",
    pt2.upperBound !== void 0 ? pt2.upperBound.toFixed(2) : "N/A",
    String(pt2.isForecast ? pt2.forecastStreams : pt2.actualStreams || 0)
  ]);
  const csvContent = [headers.join(","), ...rows.map((r) => r.map((v2) => `"${v2 || ""}"`).join(","))].join("\n");
  return new Response(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="Rudraatma_ML_Royalty_Forecast.csv"`
    }
  });
});
dashboardRoutes.post("/api/dashboard/users", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const { name, email, role } = await parseJsonBody(c);
  if (!name || !email) return c.json({ error: "Name and email are required." }, 400);
  const sql = c.get("sql");
  const dashboard = await dbGetDashboard(sql, user);
  const newMember = {
    id: "tm-" + (dashboard.teamMembers.length + 1),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: role || "Viewer",
    status: "Invited"
  };
  dashboard.teamMembers.push(newMember);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, member: newMember });
});
dashboardRoutes.get("/api/profile", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  return c.json({ success: true, user: sanitizeUserForClient(user), kyc: user.kyc || { status: "Not Submitted" } });
});
dashboardRoutes.put("/api/profile", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const { fullName, country } = await parseJsonBody(c);
  if (fullName?.trim()) user.fullName = fullName.trim();
  if (country?.trim()) user.country = country.trim();
  await dbUpsertUser(c.get("sql"), user);
  return c.json({ success: true, user: sanitizeUserForClient(user) });
});
dashboardRoutes.post("/api/profile/kyc", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const body = await parseJsonBody(c);
  user.kyc = {
    ...user.kyc || {},
    ...body,
    status: "Pending",
    submittedAt: (/* @__PURE__ */ new Date()).toISOString(),
    servicesUnlocked: Boolean(user.kyc?.servicesUnlocked)
  };
  await dbUpsertUser(c.get("sql"), user);
  return c.json({ success: true, kyc: user.kyc, message: "KYC verification documents submitted for Super Admin review." });
});
async function handlePrivateKycUpload(c) {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const formData = await c.req.raw.formData().catch(() => null);
  const file = formData?.get("document") || formData?.get("file");
  if (!file || !(file instanceof File)) {
    return c.json({ error: "No KYC document uploaded." }, 400);
  }
  const ext = getExtLower(file.name);
  const allowedExts = [".jpg", ".jpeg", ".png", ".webp", ".pdf"];
  if (!allowedExts.includes(ext)) {
    return c.json({ error: "Invalid KYC file format. Upload JPG, PNG, WEBP, or PDF." }, 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    return c.json({ error: "KYC document must be under 10MB." }, 400);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const stored = await saveUploadedMedia(
    c.env,
    c.get("sql"),
    {
      userId: user.id,
      category: "kyc",
      originalName: file.name || `kyc${ext}`,
      mimeType: file.type || "application/octet-stream",
      bytes
    },
    c.get("fetcher")
  );
  return c.json({
    success: true,
    fileId: stored.id,
    fileUrl: stored.fileUrl,
    fileName: stored.fileName,
    size: stored.size
  });
}
__name(handlePrivateKycUpload, "handlePrivateKycUpload");
dashboardRoutes.post("/api/profile/upload", handlePrivateKycUpload);
dashboardRoutes.post("/api/profile/upload-kyc", handlePrivateKycUpload);
dashboardRoutes.post("/api/profile/kyc/upload", handlePrivateKycUpload);
dashboardRoutes.get("/api/artist-profile", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const [submission, dashboard, orders, promotions] = await Promise.all([
    dbGetArtistProfileSubmission(sql, user.id),
    dbGetDashboard(sql, user),
    dbListOrders(sql, user.id),
    dbListPromotions(sql)
  ]);
  const profileData = submission?.profileData || user.artistProfile || {};
  const completion = computeArtistProfileCompletion(profileData);
  const promo = promotions.find((p) => p.userId === user.id);
  return c.json({
    success: true,
    status: submission?.status || user.artistProfileStatus || "DRAFT",
    completionPercent: completion.percent,
    missingFields: completion.missingFields,
    profile: profileData,
    reviewNotes: submission?.reviewNotes,
    rejectionReason: submission?.rejectionReason,
    submittedAt: submission?.submittedAt,
    reviewedAt: submission?.reviewedAt,
    promoAllocation: promo || null,
    uploadEligibility: evaluateReleaseUploadEligibility(
      user,
      dashboard,
      orders.some((o) => o.status === "paid")
    )
  });
});
dashboardRoutes.post("/api/artist-profile/image", handleImageUpload);
async function handleArtistProfileDraft(c) {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const existing = await dbGetArtistProfileSubmission(sql, user.id);
  const merged = { ...existing?.profileData || user.artistProfile || {}, ...body, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  const completion = computeArtistProfileCompletion(merged);
  const nextStatus = existing?.status === "APPROVED" ? "APPROVED" : "DRAFT";
  user.artistProfile = merged;
  user.artistProfileStatus = nextStatus;
  await dbUpsertUser(sql, user);
  await dbSaveArtistProfileSubmission(sql, {
    id: existing?.id || `ap_${user.id}`,
    userId: user.id,
    userEmail: user.email,
    status: nextStatus,
    completionPercent: completion.percent,
    profileData: merged
  });
  return c.json({
    success: true,
    status: nextStatus,
    completionPercent: completion.percent,
    missingFields: completion.missingFields,
    profile: merged
  });
}
__name(handleArtistProfileDraft, "handleArtistProfileDraft");
dashboardRoutes.post("/api/artist-profile/draft", handleArtistProfileDraft);
dashboardRoutes.put("/api/artist-profile/draft", handleArtistProfileDraft);
dashboardRoutes.post("/api/artist-profile/submit", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const existing = await dbGetArtistProfileSubmission(sql, user.id);
  const merged = { ...existing?.profileData || user.artistProfile || {}, ...body, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  const completion = computeArtistProfileCompletion(merged);
  if (completion.percent < 70) {
    return c.json(
      {
        error: `Please complete required artist profile fields before submitting (${completion.percent}% completed). Missing: ${completion.missingFields.join(", ")}`,
        missingFields: completion.missingFields
      },
      400
    );
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  user.artistProfile = merged;
  user.artistProfileStatus = "PENDING_REVIEW";
  await dbUpsertUser(sql, user);
  await dbSaveArtistProfileSubmission(sql, {
    id: existing?.id || `ap_${user.id}`,
    userId: user.id,
    userEmail: user.email,
    status: "PENDING_REVIEW",
    completionPercent: completion.percent,
    profileData: merged,
    submittedAt: nowIso
  });
  const audit = {
    id: "aud_" + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: "ARTIST_PROFILE_SUBMITTED",
    entityType: "ArtistProfile",
    entityId: user.id,
    details: `Artist ${user.email} submitted profile (${completion.percent}% complete) for Super Admin verification.`,
    timestamp: nowIso
  };
  await dbSaveAuditLog(sql, audit);
  return c.json({
    success: true,
    status: "PENDING_REVIEW",
    completionPercent: completion.percent,
    profile: merged,
    message: "Artist profile submitted for Super Admin review."
  });
});
dashboardRoutes.get("/api/dashboard/upload-eligibility", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const [dashboard, orders] = await Promise.all([dbGetDashboard(sql, user), dbListOrders(sql, user.id)]);
  return c.json({
    success: true,
    eligibility: evaluateReleaseUploadEligibility(
      user,
      dashboard,
      orders.some((o) => o.status === "paid")
    )
  });
});
dashboardRoutes.get("/api/dashboard/financial", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const summary = await computeRealFinancialSummary(c.get("sql"), user.id);
  if (summary.dataUnavailable) {
    return c.json({ error: "Data Unavailable: Unable to read financial ledger.", dataUnavailable: true }, 503);
  }
  return c.json({ success: true, ...summary });
});

// src/routes/integrations.ts
var integrationRoutes = new Hono3();
var YOUTUBE_MIN_SCOPES = ["https://www.googleapis.com/auth/youtube.readonly"];
function escapeHtml2(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
__name(escapeHtml2, "escapeHtml");
function resolveYoutubeConfig(env, requestUrl) {
  const clientId = (env.YOUTUBE_CLIENT_ID || "").trim();
  const clientSecret = (env.YOUTUBE_CLIENT_SECRET || "").trim();
  const explicitRedirect = (env.YOUTUBE_REDIRECT_URI || "").trim();
  const baseUrl = (env.API_BASE_URL || env.BACKEND_URL || new URL(requestUrl).origin).trim().replace(/\/+$/, "");
  const redirectUri = explicitRedirect || `${baseUrl}/api/youtube/callback`;
  return {
    configured: Boolean(clientId && clientSecret),
    clientId,
    clientSecret,
    redirectUri,
    missingVars: [
      ...!clientId ? ["YOUTUBE_CLIENT_ID"] : [],
      ...!clientSecret ? ["YOUTUBE_CLIENT_SECRET"] : []
    ]
  };
}
__name(resolveYoutubeConfig, "resolveYoutubeConfig");
function renderOAuthPopupHtml(params) {
  const payload = JSON.stringify({
    type: "RUDRAATMA_YOUTUBE_OAUTH",
    success: params.ok,
    message: params.message,
    channel: params.channel || null
  }).replace(/</g, "\\u003c");
  const safeOrigin = JSON.stringify(params.targetOrigin || "*").replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Rudraatma YouTube Connection</title></head>
<body style="background:#07070b;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;">
  <div style="max-width:440px;background:#11131a;border:1px solid ${params.ok ? "#16a34a" : "#dc2626"};border-radius:14px;padding:24px;text-align:center;">
    <h2 style="margin:0 0 8px 0;">${params.ok ? "YouTube Channel Connected" : "YouTube Authorization Failed"}</h2>
    <p style="font-size:14px;color:#cbd5e1;line-height:1.5;">${escapeHtml2(params.message)}</p>
    <p style="font-size:12px;color:#64748b;">You may close this window if it does not close automatically.</p>
  </div>
  <script>
    try {
      if (window.opener) {
        window.opener.postMessage(${payload}, ${safeOrigin});
      }
    } catch (e) {}
    setTimeout(function() { try { window.close(); } catch (e) {} }, 1200);
  <\/script>
</body>
</html>`;
}
__name(renderOAuthPopupHtml, "renderOAuthPopupHtml");
integrationRoutes.get("/api/youtube/auth", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Authentication required to connect YouTube." }, 401);
  const cfg = resolveYoutubeConfig(c.env, c.req.url);
  if (!cfg.configured) {
    return c.json(
      { error: `YouTube OAuth is not configured on the server (missing: ${cfg.missingVars.join(", ")}).`, missingVars: cfg.missingVars },
      503
    );
  }
  const state = randomHex(24);
  const appOrigin = (c.req.header("Origin") || c.env.FRONTEND_URL || c.env.APP_URL || "").trim();
  await dbSaveOAuthState(c.get("sql"), {
    state,
    userId: user.id,
    provider: "youtube",
    redirectUri: cfg.redirectUri,
    appOrigin,
    expiresAt: Date.now() + 10 * 60 * 1e3
  });
  const authParams = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: YOUTUBE_MIN_SCOPES.join(" "),
    state
  });
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`;
  return c.json({
    success: true,
    authUrl,
    redirectUri: cfg.redirectUri,
    scopes: YOUTUBE_MIN_SCOPES
  });
});
integrationRoutes.get("/api/youtube/callback", async (c) => {
  const code = c.req.query("code") || "";
  const state = c.req.query("state") || "";
  const errParam = c.req.query("error") || "";
  const defaultOrigin = (c.env.FRONTEND_URL || c.env.APP_URL || "*").trim();
  if (errParam) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: `Google authorization was cancelled (${errParam}).`, targetOrigin: defaultOrigin }),
      400
    );
  }
  if (!code || !state) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: "Missing OAuth code or CSRF state token.", targetOrigin: defaultOrigin }),
      400
    );
  }
  const sql = c.get("sql");
  const stateRec = await dbConsumeOAuthState(sql, state, "youtube");
  if (!stateRec) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: "Invalid or expired OAuth state token. Please try connecting again.", targetOrigin: defaultOrigin }),
      400
    );
  }
  const targetOrigin = stateRec.appOrigin || defaultOrigin;
  const cfg = resolveYoutubeConfig(c.env, c.req.url);
  if (!cfg.configured) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: "YouTube OAuth credentials missing on backend.", targetOrigin }),
      503
    );
  }
  const fetcher = c.get("fetcher");
  const tokenRes = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: stateRec.redirectUri || cfg.redirectUri,
      grant_type: "authorization_code"
    }).toString()
  });
  if (!tokenRes.ok) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: `Google token exchange failed (HTTP ${tokenRes.status}).`, targetOrigin }),
      502
    );
  }
  const tokens = await tokenRes.json();
  const accessToken = String(tokens.access_token || "");
  if (!accessToken) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: "Google did not return a valid access token.", targetOrigin }),
      502
    );
  }
  const chRes = await fetcher(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const chData = chRes.ok ? await chRes.json() : {};
  const ch = chData?.items?.[0];
  const conn = {
    userId: stateRec.userId,
    accessToken,
    refreshToken: tokens.refresh_token || void 0,
    tokenType: tokens.token_type || "Bearer",
    scope: tokens.scope || YOUTUBE_MIN_SCOPES.join(" "),
    expiryDate: tokens.expires_in ? Date.now() + Number(tokens.expires_in) * 1e3 : void 0,
    channelId: ch?.id,
    channelTitle: ch?.snippet?.title || "YouTube Channel",
    channelThumbnail: ch?.snippet?.thumbnails?.high?.url || ch?.snippet?.thumbnails?.medium?.url || ch?.snippet?.thumbnails?.default?.url,
    channelCustomUrl: ch?.snippet?.customUrl,
    subscriberCount: ch?.statistics?.subscriberCount ? Number(ch.statistics.subscriberCount) : void 0,
    videoCount: ch?.statistics?.videoCount ? Number(ch.statistics.videoCount) : void 0,
    viewCount: ch?.statistics?.viewCount ? Number(ch.statistics.viewCount) : void 0,
    status: "connected",
    connectedAt: Date.now()
  };
  await dbSaveYoutubeConnection(sql, conn);
  return c.html(
    renderOAuthPopupHtml({
      ok: true,
      message: `Connected ${conn.channelTitle || "YouTube channel"} successfully.`,
      targetOrigin,
      channel: {
        channelId: conn.channelId,
        channelTitle: conn.channelTitle,
        channelThumbnail: conn.channelThumbnail
      }
    })
  );
});
async function refreshYoutubeTokenIfNeeded(c, conn) {
  if (!conn.expiryDate || Date.now() < conn.expiryDate - 6e4) return conn;
  if (!conn.refreshToken) {
    conn.status = "needs_reconnect";
    await dbSaveYoutubeConnection(c.get("sql"), conn);
    return conn;
  }
  const cfg = resolveYoutubeConfig(c.env, c.req.url);
  if (!cfg.configured) return conn;
  const res = await c.get("fetcher")("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: conn.refreshToken,
      grant_type: "refresh_token"
    }).toString()
  });
  if (!res.ok) {
    conn.status = "needs_reconnect";
    conn.lastError = `Token refresh returned HTTP ${res.status}`;
    await dbSaveYoutubeConnection(c.get("sql"), conn);
    return conn;
  }
  const refreshed = await res.json();
  conn.accessToken = refreshed.access_token || conn.accessToken;
  conn.expiryDate = refreshed.expires_in ? Date.now() + Number(refreshed.expires_in) * 1e3 : conn.expiryDate;
  conn.status = "connected";
  conn.lastError = void 0;
  await dbSaveYoutubeConnection(c.get("sql"), conn);
  return conn;
}
__name(refreshYoutubeTokenIfNeeded, "refreshYoutubeTokenIfNeeded");
integrationRoutes.get("/api/youtube/status", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const cfg = resolveYoutubeConfig(c.env, c.req.url);
  const existing = await dbGetYoutubeConnection(c.get("sql"), user.id);
  if (!existing) {
    return c.json({
      connected: false,
      configured: cfg.configured,
      redirectUri: cfg.redirectUri,
      missingVars: cfg.missingVars
    });
  }
  const conn = await refreshYoutubeTokenIfNeeded(c, existing);
  return c.json({
    connected: conn.status === "connected",
    status: conn.status,
    configured: cfg.configured,
    redirectUri: cfg.redirectUri,
    channel: {
      channelId: conn.channelId || "",
      channelTitle: conn.channelTitle || "",
      channelThumbnail: conn.channelThumbnail || "",
      channelCustomUrl: conn.channelCustomUrl || "",
      subscriberCount: conn.subscriberCount,
      videoCount: conn.videoCount,
      viewCount: conn.viewCount,
      connectedAt: conn.connectedAt
    },
    lastError: conn.lastError
  });
});
integrationRoutes.post("/api/youtube/disconnect", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const existing = await dbGetYoutubeConnection(sql, user.id);
  if (existing?.accessToken) {
    await c.get("fetcher")(
      `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(existing.accessToken)}`,
      { method: "POST" }
    ).catch(() => null);
  }
  await dbDeleteYoutubeConnection(sql, user.id);
  return c.json({ success: true, message: "YouTube channel disconnected cleanly." });
});
integrationRoutes.get("/api/drive/status", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ connected: false });
  return c.json({
    connected: true,
    driveUser: {
      email: conn.email || "",
      displayName: conn.displayName || "Google Drive User",
      photoUrl: conn.photoUrl || "",
      connectedAt: conn.connectedAt
    }
  });
});
integrationRoutes.post("/api/drive/connect", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized. Please login." }, 401);
  const { accessToken, email, displayName, photoUrl } = await parseJsonBody(c);
  if (!accessToken) return c.json({ error: "OAuth access token is required." }, 400);
  const conn = {
    userId: user.id,
    accessToken,
    email: email || "",
    displayName: displayName || user.fullName,
    photoUrl: photoUrl || "",
    connectedAt: Date.now()
  };
  await dbSaveDriveConnection(c.get("sql"), conn);
  return c.json({ success: true, message: "Google Drive connected and securely linked to your artist session." });
});
integrationRoutes.post("/api/drive/disconnect", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  await dbDeleteDriveConnection(c.get("sql"), user.id);
  return c.json({ success: true, message: "Google Drive disconnected." });
});
integrationRoutes.get("/api/drive/about", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: "Google Drive is not connected for this account." }, 400);
  const driveRes = await c.get("fetcher")("https://www.googleapis.com/drive/v3/about?fields=user,storageQuota", {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!driveRes.ok) {
    if (driveRes.status === 401) {
      await dbDeleteDriveConnection(sql, user.id);
      return c.json({ error: "Google Drive authorization expired. Please reconnect.", code: "TOKEN_EXPIRED" }, 401);
    }
    return c.json({ error: "Drive API error", details: await driveRes.text() }, driveRes.status);
  }
  return c.json(await driveRes.json());
});
integrationRoutes.get("/api/drive/files", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: "Google Drive is not connected for this account." }, 400);
  const folderId = c.req.query("folderId");
  const search = c.req.query("search");
  const category = c.req.query("category");
  const pageToken = c.req.query("pageToken");
  const queryParts = ["trashed = false"];
  if (search && search.trim()) {
    queryParts.push(`name contains '${search.replace(/'/g, "\\'")}'`);
  } else if (folderId && folderId !== "root") {
    queryParts.push(`'${folderId.replace(/'/g, "")}' in parents`);
  } else {
    queryParts.push(`'root' in parents`);
  }
  if (category === "audio") {
    queryParts.push(`(mimeType contains 'audio/' or name contains '.wav' or name contains '.mp3' or name contains '.flac' or name contains '.aiff' or name contains '.m4a')`);
  } else if (category === "images") {
    queryParts.push(`(mimeType contains 'image/' or name contains '.jpg' or name contains '.png' or name contains '.jpeg' or name contains '.webp')`);
  } else if (category === "documents") {
    queryParts.push(`(mimeType contains 'pdf' or mimeType contains 'document' or mimeType contains 'sheet' or mimeType contains 'text' or name contains '.pdf' or name contains '.doc')`);
  } else if (category === "folders") {
    queryParts.push(`mimeType = 'application/vnd.google-apps.folder'`);
  }
  const params = new URLSearchParams({
    q: queryParts.join(" and "),
    fields: "nextPageToken,files(id,name,mimeType,size,modifiedTime,createdTime,iconLink,thumbnailLink,webViewLink,webContentLink,parents)",
    orderBy: "folder,modifiedTime desc",
    pageSize: "50"
  });
  if (pageToken) params.append("pageToken", pageToken);
  const driveRes = await c.get("fetcher")(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!driveRes.ok) {
    if (driveRes.status === 401) {
      await dbDeleteDriveConnection(sql, user.id);
      return c.json({ error: "Google Drive authorization expired. Please reconnect.", code: "TOKEN_EXPIRED" }, 401);
    }
    return c.json({ error: "Drive API error", details: await driveRes.text() }, driveRes.status);
  }
  const data = await driveRes.json();
  return c.json({ files: data.files || [], nextPageToken: data.nextPageToken });
});
integrationRoutes.post("/api/drive/folders", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Drive is not connected." }, 400);
  const { name, parentId } = await parseJsonBody(c);
  if (!name?.trim()) return c.json({ error: "Folder name is required." }, 400);
  const body = { name: name.trim(), mimeType: "application/vnd.google-apps.folder" };
  if (parentId && parentId !== "root") body.parents = [parentId];
  const driveRes = await c.get("fetcher")("https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,parents", {
    method: "POST",
    headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!driveRes.ok) return c.json({ error: "Failed to create folder on Drive", details: await driveRes.text() }, driveRes.status);
  return c.json(await driveRes.json());
});
integrationRoutes.patch("/api/drive/files/:fileId", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Drive is not connected." }, 400);
  const { name } = await parseJsonBody(c);
  if (!name?.trim()) return c.json({ error: "New name is required." }, 400);
  const driveRes = await c.get("fetcher")(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(c.req.param("fileId"))}?fields=id,name,mimeType,modifiedTime,size`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() })
    }
  );
  if (!driveRes.ok) return c.json({ error: "Failed to rename Drive item", details: await driveRes.text() }, driveRes.status);
  return c.json(await driveRes.json());
});
integrationRoutes.delete("/api/drive/files/:fileId", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Drive is not connected." }, 400);
  const driveRes = await c.get("fetcher")(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(c.req.param("fileId"))}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!driveRes.ok) return c.json({ error: "Failed to delete file from Drive", details: await driveRes.text() }, driveRes.status);
  return c.json({ success: true, message: "Item deleted successfully from Google Drive." });
});
integrationRoutes.post("/api/drive/upload", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Drive is not connected." }, 400);
  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = formData?.get("file");
  const file = rawFile && typeof rawFile !== "string" && typeof rawFile.arrayBuffer === "function" ? rawFile : null;
  if (!file) {
    return c.json({ error: "No file was provided for upload." }, 400);
  }
  if (file.size > 100 * 1024 * 1024) return c.json({ error: "Drive upload limit is 100MB." }, 400);
  const parentId = formData?.get("parentId");
  const boundary = "-------314159265358979323846";
  const delimiter = `\r
--${boundary}\r
`;
  const closeDelimiter = `\r
--${boundary}--`;
  const metadata = { name: file.name, mimeType: file.type || "application/octet-stream" };
  if (typeof parentId === "string" && parentId && parentId !== "root") metadata.parents = [parentId];
  const encoder2 = new TextEncoder();
  const headerPart = encoder2.encode(
    delimiter + "Content-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify(metadata) + delimiter + `Content-Type: ${file.type || "application/octet-stream"}\r
\r
`
  );
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const tailPart = encoder2.encode(closeDelimiter);
  const combined = new Uint8Array(headerPart.length + fileBytes.length + tailPart.length);
  combined.set(headerPart, 0);
  combined.set(fileBytes, headerPart.length);
  combined.set(tailPart, headerPart.length + fileBytes.length);
  const driveRes = await c.get("fetcher")(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,iconLink,thumbnailLink,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${conn.accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body: combined
    }
  );
  if (!driveRes.ok) return c.json({ error: "Google Drive upload failed", details: await driveRes.text() }, driveRes.status);
  return c.json(await driveRes.json());
});
async function proxyDriveBinary(c, dispositionType) {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Drive is not connected." }, 400);
  const safeId = encodeURIComponent(c.req.param("fileId"));
  const fetcher = c.get("fetcher");
  const metaRes = await fetcher(`https://www.googleapis.com/drive/v3/files/${safeId}?fields=id,name,mimeType,size`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!metaRes.ok) return c.json({ error: "File metadata not found" }, metaRes.status);
  const meta = await metaRes.json();
  const mediaRes = await fetcher(`https://www.googleapis.com/drive/v3/files/${safeId}?alt=media`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!mediaRes.ok) return c.json({ error: "Unable to fetch file content from Drive." }, mediaRes.status);
  const headers = {
    "Content-Type": meta.mimeType || (dispositionType === "inline" ? "audio/mpeg" : "application/octet-stream")
  };
  if (dispositionType === "attachment") {
    headers["Content-Disposition"] = `attachment; filename="${encodeURIComponent(meta.name)}"`;
  }
  return new Response(mediaRes.body, { status: 200, headers });
}
__name(proxyDriveBinary, "proxyDriveBinary");
integrationRoutes.get("/api/drive/files/:fileId/download", (c) => proxyDriveBinary(c, "attachment"));
integrationRoutes.get("/api/drive/files/:fileId/stream", (c) => proxyDriveBinary(c, "inline"));
function generateUserSheetData(user, dashboard) {
  const artists = dashboard.artists || [];
  const labels = dashboard.labels || [];
  const releases = dashboard.releases || [];
  const royalties = dashboard.monthlyRoyalties || [];
  const dspBreakdown = dashboard.dspBreakdown || [];
  const totalRoyalties = royalties.reduce((sum, r) => sum + (r.netRoyalty || 0), 0);
  const totalStreams = royalties.reduce((sum, r) => sum + (r.streams || 0), 0);
  return [
    {
      range: "Overview!A1:D13",
      values: [
        ["RUDRAATMA MUSIC \u2013 ARTIST CATALOG & REVENUE MASTER"],
        ["Account Holder:", user.fullName, "Account Email:", user.email],
        ["Portal Synchronized:", (/* @__PURE__ */ new Date()).toISOString(), "Platform:", "Rudraatma Music Distribution"],
        [],
        ["SUMMARY METRICS", "CURRENT VALUE", "STATUS / NOTES"],
        ["Active Artists & Performers", String(artists.length), "Registered under account"],
        ["Approved Record Labels", String(labels.length), "Verified label profiles"],
        ["Total Releases In Catalog", String(releases.length), "Singles, EPs & Albums"],
        ["Cumulative Net Royalties", `\u20B9${totalRoyalties.toLocaleString("en-IN")}`, "100% Artist Keep Payouts"],
        ["Total Reconciled Streams", String(totalStreams.toLocaleString("en-IN")), "Aggregated DSP Streams"],
        ["Current Subscription Plan", dashboard.subscription?.planName || "None", dashboard.subscription?.status || "Inactive"]
      ]
    },
    {
      range: `Releases!A1:I${Math.max(releases.length + 1, 2)}`,
      values: [
        ["Release ID", "Release Title", "Primary Artist", "Record Label", "UPC / Barcode", "Release Date", "Status", "Tracks", "Language"],
        ...releases.length > 0 ? releases.map((r) => [r.id, r.title, r.artist, r.label, r.upc || "Processing", r.releaseDate, r.status, String(r.tracks?.length || 1), r.language || "Hindi"]) : [["\u2014", "No releases uploaded yet", "\u2014", "\u2014", "\u2014", "\u2014", "Empty", "0", "\u2014"]]
      ]
    },
    {
      range: `Royalties!A1:G${Math.max(royalties.length + 1, 2)}`,
      values: [
        ["Month Code", "Statement Period", "Gross Royalties (INR)", "Platform Fee (INR)", "Net Artist Share (INR)", "Stream Count", "Payout Status"],
        ...royalties.length > 0 ? royalties.map((m) => [m.month, m.monthLabel || m.month, String(m.grossRoyalty || 0), String((m.grossRoyalty || 0) - (m.netRoyalty || 0)), String(m.netRoyalty || 0), String(m.streams || 0), m.status || "Cleared"]) : [["\u2014", "No statements yet", "0", "0", "0", "0", "Awaiting DSP Feed"]]
      ]
    },
    {
      range: `Streaming!A1:E${Math.max(dspBreakdown.length + 1, 2)}`,
      values: [
        ["DSP", "Royalties (INR)", "Streams", "Market Share", "Currency"],
        ...dspBreakdown.length > 0 ? dspBreakdown.map((d2) => [d2.name, String(d2.royalties || 0), String(d2.streams || 0), `${d2.percentage}%`, "INR"]) : [["\u2014", "0", "0", "0%", "INR"]]
      ]
    }
  ];
}
__name(generateUserSheetData, "generateUserSheetData");
integrationRoutes.get("/api/sheets/status", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ connected: false });
  return c.json({
    connected: true,
    sheetsUser: { email: conn.email || "", displayName: conn.displayName || "Google Account", photoUrl: conn.photoUrl || "", connectedAt: conn.connectedAt }
  });
});
integrationRoutes.post("/api/sheets/connect", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const { accessToken, email, displayName, photoUrl } = await parseJsonBody(c);
  if (!accessToken) return c.json({ error: "OAuth access token is required." }, 400);
  await dbSaveDriveConnection(c.get("sql"), {
    userId: user.id,
    accessToken,
    email: email || "",
    displayName: displayName || user.fullName,
    photoUrl: photoUrl || "",
    connectedAt: Date.now()
  });
  return c.json({ success: true, message: "Google Sheets connected securely to your session." });
});
integrationRoutes.post("/api/sheets/disconnect", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  await dbDeleteDriveConnection(c.get("sql"), user.id);
  return c.json({ success: true, message: "Google Sheets disconnected." });
});
integrationRoutes.get("/api/sheets/list", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: "Google Sheets is not connected for this account." }, 400);
  const driveRes = await c.get("fetcher")(
    "https://www.googleapis.com/drive/v3/files?q=mimeType='application/vnd.google-apps.spreadsheet' and trashed=false&fields=files(id,name,webViewLink,createdTime,modifiedTime)&orderBy=modifiedTime desc&pageSize=50",
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!driveRes.ok) {
    if (driveRes.status === 401) {
      await dbDeleteDriveConnection(sql, user.id);
      return c.json({ error: "Google authorization expired. Please reconnect.", code: "TOKEN_EXPIRED" }, 401);
    }
    return c.json({ error: "Drive error listing sheets", details: await driveRes.text() }, driveRes.status);
  }
  const data = await driveRes.json();
  return c.json({ spreadsheets: data.files || [] });
});
integrationRoutes.post("/api/sheets/create", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: "Google Sheets is not connected." }, 400);
  const { title, type } = await parseJsonBody(c);
  const spreadSheetTitle = title?.trim() || `Rudraatma Music \u2013 Master Catalog & Royalties (${user.fullName})`;
  const isMasterCatalog = type !== "blank";
  const sheetsToCreate = isMasterCatalog ? ["Overview", "Artists", "Labels", "Releases", "Royalties", "Streaming"].map((t) => ({ properties: { title: t, gridProperties: { frozenRowCount: 1 } } })) : [{ properties: { title: "Sheet1", gridProperties: { frozenRowCount: 1 } } }];
  const fetcher = c.get("fetcher");
  const createRes = await fetcher("https://sheets.googleapis.com/v4/spreadsheets", {
    method: "POST",
    headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ properties: { title: spreadSheetTitle }, sheets: sheetsToCreate })
  });
  if (!createRes.ok) return c.json({ error: "Failed to create spreadsheet on Google Sheets", details: await createRes.text() }, createRes.status);
  const createdSheet = await createRes.json();
  const spreadsheetId = createdSheet.spreadsheetId;
  if (isMasterCatalog) {
    const dashboard = await dbGetDashboard(sql, user);
    await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ valueInputOption: "USER_ENTERED", data: generateUserSheetData(user, dashboard) })
    });
  }
  return c.json({
    spreadsheetId,
    title: spreadSheetTitle,
    webViewLink: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheets: (createdSheet.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount,
      columnCount: s.properties.gridProperties?.columnCount
    }))
  });
});
integrationRoutes.get("/api/sheets/:spreadsheetId", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Sheets is not connected." }, 400);
  const safeId = encodeURIComponent(c.req.param("spreadsheetId"));
  const sheetRes = await c.get("fetcher")(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title,gridProperties)`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!sheetRes.ok) return c.json({ error: "Failed to get spreadsheet details", details: await sheetRes.text() }, sheetRes.status);
  const data = await sheetRes.json();
  return c.json({
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || "Spreadsheet",
    webViewLink: `https://docs.google.com/spreadsheets/d/${safeId}/edit`,
    sheets: (data.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount,
      columnCount: s.properties.gridProperties?.columnCount
    }))
  });
});
integrationRoutes.get("/api/sheets/:spreadsheetId/values", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Sheets is not connected." }, 400);
  const safeId = encodeURIComponent(c.req.param("spreadsheetId"));
  const range = c.req.query("range") || "A1:Z100";
  const valRes = await c.get("fetcher")(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(range)}`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!valRes.ok) return c.json({ error: "Failed to read sheet values", details: await valRes.text() }, valRes.status);
  const data = await valRes.json();
  return c.json({ range: data.range, majorDimension: data.majorDimension, values: data.values || [] });
});
integrationRoutes.put("/api/sheets/:spreadsheetId/values", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Sheets is not connected." }, 400);
  const safeId = encodeURIComponent(c.req.param("spreadsheetId"));
  const { range, values } = await parseJsonBody(c);
  if (!range || !values) return c.json({ error: "Range and values array are required." }, 400);
  const updateRes = await c.get("fetcher")(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ range, majorDimension: "ROWS", values })
    }
  );
  if (!updateRes.ok) return c.json({ error: "Failed to update sheet values", details: await updateRes.text() }, updateRes.status);
  const data = await updateRes.json();
  return c.json({ updatedCells: data.updatedCells || 0, updatedRows: data.updatedRows || 0 });
});
integrationRoutes.post("/api/sheets/:spreadsheetId/append", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Sheets is not connected." }, 400);
  const safeId = encodeURIComponent(c.req.param("spreadsheetId"));
  const { sheetName, values } = await parseJsonBody(c);
  if (!sheetName || !values) return c.json({ error: "sheetName and values array are required." }, 400);
  const appendRes = await c.get("fetcher")(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(sheetName)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ majorDimension: "ROWS", values })
    }
  );
  if (!appendRes.ok) return c.json({ error: "Failed to append row", details: await appendRes.text() }, appendRes.status);
  return c.json(await appendRes.json());
});
integrationRoutes.post("/api/sheets/:spreadsheetId/sync", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: "Google Sheets is not connected." }, 400);
  const safeId = encodeURIComponent(c.req.param("spreadsheetId"));
  const fetcher = c.get("fetcher");
  const metaRes = await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=sheets.properties.title`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!metaRes.ok) return c.json({ error: "Failed to read spreadsheet structure." }, metaRes.status);
  const metaData = await metaRes.json();
  const existingTitles = new Set((metaData.sheets || []).map((s) => s.properties.title));
  const addSheetRequests = ["Overview", "Artists", "Labels", "Releases", "Royalties", "Streaming"].filter((t) => !existingTitles.has(t)).map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } }));
  if (addSheetRequests.length > 0) {
    await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${safeId}:batchUpdate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ requests: addSheetRequests })
    });
  }
  const dashboard = await dbGetDashboard(sql, user);
  const updateRes = await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values:batchUpdate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ valueInputOption: "USER_ENTERED", data: generateUserSheetData(user, dashboard) })
  });
  if (!updateRes.ok) return c.json({ error: "Failed to write sync data to Google Sheets", details: await updateRes.text() }, updateRes.status);
  return c.json({
    success: true,
    message: "Google Spreadsheet successfully synchronized with your latest catalog and royalty statements.",
    lastSynced: (/* @__PURE__ */ new Date()).toISOString()
  });
});
integrationRoutes.get("/api/sheets/:spreadsheetId/export", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetDriveConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Google Sheets is not connected." }, 400);
  const safeId = encodeURIComponent(c.req.param("spreadsheetId"));
  const format = (c.req.query("format") || "xlsx").toLowerCase();
  const mime = format === "pdf" ? "application/pdf" : format === "csv" ? "text/csv" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const expRes = await c.get("fetcher")(
    `https://www.googleapis.com/drive/v3/files/${safeId}/export?mimeType=${encodeURIComponent(mime)}`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!expRes.ok) return c.json({ error: "Failed to export Google Sheet." }, expRes.status);
  return new Response(expRes.body, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="Rudraatma_Sheet_Export.${format}"`
    }
  });
});
integrationRoutes.get("/api/gmail/status", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ connected: false });
  return c.json({
    connected: true,
    gmailUser: { email: conn.email || "", displayName: conn.displayName || "Gmail Account", photoUrl: conn.photoUrl || "", connectedAt: conn.connectedAt }
  });
});
integrationRoutes.post("/api/gmail/connect", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const { accessToken, refreshToken, expiryDate, email, displayName, photoUrl } = await parseJsonBody(c);
  if (!accessToken) return c.json({ error: "OAuth access token is required." }, 400);
  const conn = {
    userId: user.id,
    accessToken,
    refreshToken,
    expiryDate,
    email: email || "",
    displayName: displayName || user.fullName,
    photoUrl: photoUrl || "",
    connectedAt: Date.now()
  };
  await dbSaveGmailConnection(c.get("sql"), conn);
  return c.json({ success: true, message: "Gmail connected securely." });
});
integrationRoutes.post("/api/gmail/disconnect", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  await dbDeleteGmailConnection(c.get("sql"), user.id);
  return c.json({ success: true });
});
integrationRoutes.get("/api/gmail/profile", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const res = await c.get("fetcher")("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!res.ok) return c.json({ error: "Failed to load Gmail profile." }, res.status);
  return c.json(await res.json());
});
integrationRoutes.get("/api/gmail/labels", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const res = await c.get("fetcher")("https://gmail.googleapis.com/gmail/v1/users/me/labels", {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!res.ok) return c.json({ error: "Failed to load Gmail labels." }, res.status);
  return c.json(await res.json());
});
integrationRoutes.get("/api/gmail/messages", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const params = new URLSearchParams({ maxResults: c.req.query("maxResults") || "20" });
  if (c.req.query("q")) params.set("q", c.req.query("q"));
  if (c.req.query("labelIds")) params.set("labelIds", c.req.query("labelIds"));
  if (c.req.query("pageToken")) params.set("pageToken", c.req.query("pageToken"));
  const res = await c.get("fetcher")(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!res.ok) return c.json({ error: "Failed to fetch Gmail messages." }, res.status);
  return c.json(await res.json());
});
integrationRoutes.get("/api/gmail/messages/:id", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const res = await c.get("fetcher")(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param("id"))}`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!res.ok) return c.json({ error: "Message not found." }, res.status);
  return c.json(await res.json());
});
integrationRoutes.get("/api/gmail/messages/:messageId/attachments/:attachmentId", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const res = await c.get("fetcher")(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param("messageId"))}/attachments/${encodeURIComponent(c.req.param("attachmentId"))}`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!res.ok) return c.json({ error: "Attachment not found." }, res.status);
  return c.json(await res.json());
});
integrationRoutes.post("/api/gmail/send", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const { to: to2, subject, body, threadId } = await parseJsonBody(c);
  if (!to2 || !subject) return c.json({ error: "Recipient and subject are required." }, 400);
  const mimeLines = [
    `To: ${to2}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    body || ""
  ];
  const raw2 = base64EncodeText(mimeLines.join("\r\n")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const res = await c.get("fetcher")("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: raw2, ...threadId ? { threadId } : {} })
  });
  if (!res.ok) return c.json({ error: "Failed to send Gmail message." }, res.status);
  return c.json(await res.json());
});
integrationRoutes.post("/api/gmail/messages/:id/modify", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const body = await parseJsonBody(c);
  const res = await c.get("fetcher")(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param("id"))}/modify`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${conn.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }
  );
  if (!res.ok) return c.json({ error: "Failed to modify message." }, res.status);
  return c.json(await res.json());
});
integrationRoutes.post("/api/gmail/messages/:id/trash", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const res = await c.get("fetcher")(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param("id"))}/trash`,
    { method: "POST", headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!res.ok) return c.json({ error: "Failed to trash message." }, res.status);
  return c.json(await res.json());
});
integrationRoutes.delete("/api/gmail/messages/:id", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const conn = await dbGetGmailConnection(c.get("sql"), user.id);
  if (!conn) return c.json({ error: "Gmail is not connected." }, 400);
  const res = await c.get("fetcher")(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param("id"))}`,
    { method: "DELETE", headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!res.ok) return c.json({ error: "Failed to delete message." }, res.status);
  return c.json({ success: true });
});

// src/routes/admin.ts
var adminRoutes = new Hono3();
adminRoutes.get("/api/admin/overview", requireAdmin, async (c) => {
  const sql = c.get("sql");
  const [users, dashboards, orders] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql)
  ]);
  const userMap = new Map(users.map((u) => [u.id, u]));
  const allReleases = [];
  for (const row of dashboards) {
    const owner = userMap.get(row.userId);
    for (const rel of row.data?.releases || []) {
      allReleases.push({ ...rel, ownerName: owner?.fullName || "Artist", ownerEmail: owner?.email || "" });
    }
  }
  return c.json({
    metrics: {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.isActive).length,
      totalReleases: allReleases.length,
      pendingReviewCount: allReleases.filter((r) => r.status === "Under Review" || r.status === "Submitted").length,
      approvedCount: allReleases.filter((r) => ["Approved", "Distributed", "Delivered", "Live"].includes(r.status)).length,
      paidOrdersCount: orders.filter((o) => o.status === "paid").length,
      totalRevenueINR: orders.filter((o) => o.status === "paid").reduce((s, o) => s + Number(o.amount || 0), 0)
    }
  });
});
adminRoutes.get("/api/admin/releases", requireAdmin, async (c) => {
  const sql = c.get("sql");
  const [users, dashboards] = await Promise.all([dbListUsers(sql), dbListDashboards(sql)]);
  const userMap = new Map(users.map((u) => [u.id, u]));
  const releases = [];
  for (const row of dashboards) {
    const owner = userMap.get(row.userId);
    for (const rel of row.data?.releases || []) {
      releases.push({ ...rel, ownerName: owner?.fullName || "Artist", ownerEmail: owner?.email || "" });
    }
  }
  return c.json({ releases });
});
adminRoutes.post("/api/admin/releases/:id/review", requireAdmin, async (c) => {
  const adminUser = await getAuthenticatedUser(c);
  const releaseId = c.req.param("id");
  const { decision, reason, notes } = await parseJsonBody(c);
  const normalized = String(decision || "").toLowerCase();
  let newStatus = "Approved";
  let notifType = "approved";
  if (normalized === "reject" || normalized === "rejected") {
    newStatus = "Rejected";
    notifType = "rejected";
  } else if (normalized === "changes" || normalized === "changes_requested" || normalized === "action_required") {
    newStatus = "Changes Requested";
    notifType = "changes_requested";
  }
  if ((newStatus === "Rejected" || newStatus === "Changes Requested") && !reason?.trim()) {
    return c.json({ error: "A detailed reason is required when rejecting or requesting changes." }, 400);
  }
  const sql = c.get("sql");
  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const idx = (row.data?.releases || []).findIndex((r) => r.id === releaseId);
    if (idx >= 0) {
      if (row.userId === adminUser.id) {
        return c.json({ error: "Self-review forbidden: Administrators cannot approve their own releases." }, 403);
      }
      const rel = row.data.releases[idx];
      const prevStatus = rel.status;
      rel.status = newStatus;
      rel.lastReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
      rel.reviewedByEmail = adminUser.email;
      rel.adminReviewNotes = notes?.trim() || reason?.trim() || "";
      if (newStatus === "Rejected") rel.adminRejectReason = reason?.trim();
      if (newStatus === "Changes Requested") rel.adminChangesRequired = reason?.trim();
      await dbSaveDashboard(sql, row.userId, row.data);
      await dbSaveReviewHistory(sql, {
        id: "revh_" + Date.now(),
        releaseId: rel.id,
        userId: row.userId,
        actorType: adminUser.role,
        actorEmail: adminUser.email,
        previousStatus: prevStatus,
        newStatus,
        action: `ADMIN_${newStatus.toUpperCase().replace(/\s+/g, "_")}`,
        reason: reason?.trim()
      });
      const notif = {
        id: "notif_" + Date.now(),
        recipient_user_id: row.userId,
        release_id: rel.id,
        notification_type: notifType,
        title: `Release ${newStatus}: ${rel.title}`,
        message: reason?.trim() || notes?.trim() || `Your release "${rel.title}" status is now ${newStatus}.`,
        admin_reason: reason?.trim(),
        release_title: rel.title,
        artist_name: rel.artist,
        artwork_url: rel.artworkUrl,
        created_at: (/* @__PURE__ */ new Date()).toISOString(),
        expires_at: Date.now() + 48 * 3600 * 1e3
      };
      await dbSaveNotification(sql, notif);
      await dbSaveAuditLog(sql, {
        id: "aud_" + Date.now(),
        actorEmail: adminUser.email,
        actorRole: adminUser.role,
        action: `RELEASE_${newStatus.toUpperCase().replace(/\s+/g, "_")}`,
        entityType: "Release",
        entityId: rel.id,
        details: `${adminUser.email} updated release "${rel.title}" (${rel.id}) from ${prevStatus} to ${newStatus}.`,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
      return c.json({ success: true, release: rel });
    }
  }
  return c.json({ error: "Release not found." }, 404);
});
adminRoutes.get("/api/admin/users", requireAdmin, async (c) => {
  const users = await dbListUsers(c.get("sql"));
  return c.json({ users: users.map(sanitizeUserForClient) });
});
adminRoutes.get("/api/admin/plans", requireAdmin, async (c) => {
  const overrides = await dbGetPlatformSetting(c.get("sql"), "plan_catalog_overrides");
  return c.json({ plans: Object.values(buildPlanCatalog(overrides || void 0)) });
});
adminRoutes.post("/api/admin/plans/:id/toggle", requireAdmin, async (c) => {
  const adminUser = await getAuthenticatedUser(c);
  const planId = c.req.param("id");
  const sql = c.get("sql");
  const overrides = await dbGetPlatformSetting(sql, "plan_catalog_overrides") || {};
  const catalog = buildPlanCatalog(overrides);
  if (!catalog[planId]) return c.json({ error: "Plan not found." }, 404);
  const nextEnabled = !catalog[planId].enabled;
  overrides[planId] = { ...overrides[planId] || {}, enabled: nextEnabled };
  await dbSavePlatformSetting(sql, "plan_catalog_overrides", overrides);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: adminUser.email,
    actorRole: adminUser.role,
    action: nextEnabled ? "PLAN_ENABLED" : "PLAN_DISABLED",
    entityType: "Plan",
    entityId: planId,
    details: `${adminUser.email} set plan ${planId} enabled=${nextEnabled}.`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({ success: true, plan: { ...catalog[planId], enabled: nextEnabled } });
});
adminRoutes.get("/api/admin/customers", requireAdmin, async (c) => {
  const sql = c.get("sql");
  const [users, dashboards, orders] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql)
  ]);
  const dashMap = new Map(dashboards.map((d2) => [d2.userId, d2.data]));
  const customers = users.filter((u) => u.role !== "SUPER_ADMIN" && u.role !== "admin").map((u) => {
    const dash = dashMap.get(u.id);
    const userOrders = orders.filter((o) => o.userId === u.id && o.status === "paid");
    return {
      ...sanitizeUserForClient(u),
      releasesCount: dash?.releases?.length || 0,
      subscription: dash?.subscription || null,
      totalSpentINR: userOrders.reduce((s, o) => s + Number(o.amount || 0), 0)
    };
  });
  return c.json({ customers });
});
adminRoutes.post("/api/admin/subscriptions/grant", requireAdmin, async (c) => {
  const adminUser = await getAuthenticatedUser(c);
  const { userEmail, planId, durationDays, reason } = await parseJsonBody(c);
  if (!userEmail || !planId) return c.json({ error: "Customer email and planId are required." }, 400);
  const sql = c.get("sql");
  const [targetUser, overrides] = await Promise.all([
    dbGetUserByEmail(sql, userEmail.trim().toLowerCase()),
    dbGetPlatformSetting(sql, "plan_catalog_overrides")
  ]);
  if (!targetUser) return c.json({ error: "No registered customer found with email " + userEmail.trim().toLowerCase() }, 404);
  const catalog = buildPlanCatalog(overrides || void 0);
  const plan = catalog[planId];
  if (!plan) return c.json({ error: "Invalid planId." }, 400);
  const days = Number(durationDays) > 0 ? Number(durationDays) : plan.validityDays || 30;
  const now = /* @__PURE__ */ new Date();
  const expiresAtIso = new Date(now.getTime() + days * 864e5).toISOString();
  const renewsAtDate = expiresAtIso.split("T")[0];
  const grantRef = `GRANT-${Date.now().toString().slice(-6)}`;
  targetUser.selectedPlanId = plan.id;
  const db = await dbGetDashboard(sql, targetUser);
  db.planId = plan.id;
  db.subscription = {
    status: "active",
    planId: plan.id,
    planName: plan.name,
    billingFrequency: plan.type,
    startedAt: now.toISOString(),
    expiresAt: expiresAtIso,
    renewsAt: renewsAtDate,
    orderId: grantRef,
    paymentId: grantRef,
    amount: 0,
    autoRenew: false,
    paymentStatus: "Administrative Grant",
    daysRemaining: days
  };
  db.transactions.unshift({
    id: "tx-grant-" + Date.now().toString().slice(-6),
    type: "Credit",
    amount: 0,
    description: `Administrative Plan Grant: ${plan.name} (${days} days) - ${reason || "Admin Authorized"}`,
    status: "Completed",
    reference: grantRef,
    date: now.toISOString().split("T")[0]
  });
  await Promise.all([
    dbUpsertUser(sql, targetUser),
    dbSaveDashboard(sql, targetUser.id, db),
    dbSaveAuditLog(sql, {
      id: "aud_" + Date.now(),
      actorEmail: adminUser.email,
      actorRole: adminUser.role,
      action: "SUBSCRIPTION_MANUALLY_GRANTED",
      entityType: "UserSubscription",
      entityId: targetUser.id,
      details: `Granted "${plan.name}" (${days} days until ${renewsAtDate}) to ${targetUser.email}. Reason: ${reason || "Administrative Grant"}.`,
      timestamp: now.toISOString()
    })
  ]);
  return c.json({
    success: true,
    message: `Successfully granted "${plan.name}" to ${targetUser.email} for ${days} days.`,
    subscription: db.subscription
  });
});
adminRoutes.post("/api/admin/subscriptions/revoke", requireAdmin, async (c) => {
  const adminUser = await getAuthenticatedUser(c);
  const { userEmail, reason } = await parseJsonBody(c);
  if (!userEmail) return c.json({ error: "Customer email is required." }, 400);
  const sql = c.get("sql");
  const targetUser = await dbGetUserByEmail(sql, userEmail.trim().toLowerCase());
  if (!targetUser) return c.json({ error: "No registered customer found with email " + userEmail.trim().toLowerCase() }, 404);
  const db = await dbGetDashboard(sql, targetUser);
  const prevPlan = db.subscription?.planName || "Current Plan";
  if (db.subscription) {
    db.subscription.status = "revoked";
    db.subscription.revokedAt = (/* @__PURE__ */ new Date()).toISOString();
    db.subscription.revocationReason = reason || "Revoked by Super Admin";
    db.subscription.daysRemaining = 0;
  }
  await dbSaveDashboard(sql, targetUser.id, db);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: adminUser.email,
    actorRole: adminUser.role,
    action: "SUBSCRIPTION_MANUALLY_REVOKED",
    entityType: "UserSubscription",
    entityId: targetUser.id,
    details: `Revoked "${prevPlan}" from ${targetUser.email}. Reason: ${reason || "Administrative Revocation"}.`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({
    success: true,
    message: `Successfully revoked subscription for ${targetUser.email}.`,
    subscription: db.subscription
  });
});
adminRoutes.get("/api/admin/audit-logs", requireAdmin, async (c) => {
  return c.json({ auditLogs: await dbListAuditLogs(c.get("sql")) });
});
adminRoutes.get("/api/admin/payments", requireAdmin, async (c) => {
  return c.json({ orders: await dbListOrders(c.get("sql")) });
});

// src/lib/automationHelpers.ts
var DEFAULT_AI_AUTOMATION_SETTINGS = {
  general: {
    brandName: "Rudraatma Music Distribution",
    supportEmail: OFFICIAL_COMPANY_EMAIL,
    defaultLanguage: "English",
    timezone: "Asia/Kolkata"
  },
  chatHistory: {
    allowChatHistoryAccess: true,
    retentionDays: 90,
    autoSummarizeSessions: true,
    allowExport: true
  },
  userPermissions: {
    allowAiUserDataAccess: true,
    allowUserPromoOptOut: true,
    allowArtistSupportTickets: true,
    requireVerifiedEmailForTickets: true
  },
  privacySecurity: {
    redactPiiInPrompts: true,
    allowExternalAiContext: true,
    auditRetentionDays: 365,
    requireReasonOnRevoke: true
  },
  aiBehaviour: {
    aiMasterPaused: false,
    aiEnabled: true,
    activeModel: "gemini-2.5-flash",
    temperature: 0.3,
    responseTone: "professional",
    systemGuidance: "Assist artists and administrators accurately with music distribution, releases, royalties, and support without fabricating account balances or policy exceptions.",
    confidenceThreshold: 78
  },
  emailNotifications: {
    allowAutomaticEmailSending: true,
    allowAiPromotionalEmailAutomation: false,
    promoRequireSuperAdminApproval: true,
    dailyPromoSendCap: 1e3,
    enableTicketEmailNotifications: true
  },
  supportManagement: {
    allowAiReadSupportTickets: true,
    allowAiGenerateSupportReplies: true,
    allowAiAutoReplyTickets: false,
    allowAiEscalateTickets: true,
    allowAiSendTicketNotifications: false,
    escalationKeywords: [
      "refund",
      "legal",
      "dmca",
      "copyright",
      "fraud",
      "chargeback",
      "urgent",
      "payout failed",
      "takedown dispute",
      "suspend"
    ]
  },
  automationApprovals: {
    requireApprovalForBulkPromo: true,
    requireApprovalForTicketAutoReply: true,
    autoPauseEmailOnHighFailureRate: true,
    failureRatePauseThresholdPct: 40
  },
  apiIntegrations: {
    geminiPreferredModel: "gemini-2.5-flash",
    appsScriptRelayTimeoutMs: 15e3
  },
  accountManagement: {
    emergencyContactEmail: OFFICIAL_COMPANY_EMAIL,
    sessionTimeoutMinutes: 60,
    pauseNote: "",
    lastPausedAt: null,
    lastPausedBy: null
  }
};
function mergeAiServiceSettings(stored) {
  return {
    aiAutoReviewEnabled: stored?.aiAutoReviewEnabled ?? stored?.aiReviewEnabled ?? true,
    autoApproveThreshold: stored?.autoApproveThreshold ?? 22,
    autoRejectThreshold: stored?.autoRejectThreshold ?? 80,
    acoustIdThreshold: stored?.acoustIdThreshold ?? 0.72,
    geminiModel: stored?.geminiModel || stored?.activeModel || "gemini-2.5-flash",
    maxRetries: stored?.maxRetries ?? 3,
    aiReviewEnabled: stored?.aiReviewEnabled ?? stored?.aiAutoReviewEnabled ?? true,
    geminiAnalysisEnabled: stored?.geminiAnalysisEnabled ?? true,
    audioFingerprintingEnabled: stored?.audioFingerprintingEnabled ?? true,
    acoustIdMatchingEnabled: stored?.acoustIdMatchingEnabled ?? true,
    duplicateDetectionEnabled: stored?.duplicateDetectionEnabled ?? true,
    artworkReviewEnabled: stored?.artworkReviewEnabled ?? true,
    metadataReviewEnabled: stored?.metadataReviewEnabled ?? true,
    autoApprovalEnabled: stored?.autoApprovalEnabled ?? false,
    autoRejectionEnabled: stored?.autoRejectionEnabled ?? false,
    confidenceThreshold: stored?.confidenceThreshold ?? 78,
    maxAudioFileSizeMB: stored?.maxAudioFileSizeMB ?? 150,
    jobConcurrency: stored?.jobConcurrency ?? 2,
    activeModel: stored?.activeModel || stored?.geminiModel || "gemini-2.5-flash"
  };
}
__name(mergeAiServiceSettings, "mergeAiServiceSettings");
function mergeDeep(target, patch) {
  const out = { ...target };
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return out;
  for (const key of Object.keys(patch)) {
    const val = patch[key];
    if (val === void 0) continue;
    if (val && typeof val === "object" && !Array.isArray(val) && out[key] && typeof out[key] === "object" && !Array.isArray(out[key])) {
      out[key] = mergeDeep(out[key], val);
    } else {
      out[key] = val;
    }
  }
  return out;
}
__name(mergeDeep, "mergeDeep");
async function loadAiAutomationSettings(sql) {
  const stored = await dbGetPlatformSetting(sql, "ai_automation_settings");
  const base = JSON.parse(JSON.stringify(DEFAULT_AI_AUTOMATION_SETTINGS));
  return stored ? mergeDeep(base, stored) : base;
}
__name(loadAiAutomationSettings, "loadAiAutomationSettings");
function isAiMasterActive(settings) {
  if (settings.aiBehaviour.aiMasterPaused) {
    return { allowed: false, reason: "AI Automation is paused via Super Admin Emergency Kill Switch." };
  }
  if (!settings.aiBehaviour.aiEnabled) {
    return { allowed: false, reason: "Master AI Engine is disabled in Settings -> AI Behaviour." };
  }
  return { allowed: true };
}
__name(isAiMasterActive, "isAiMasterActive");
async function appendAutomationLog(sql, entry) {
  const existing = await dbGetPlatformSetting(sql, "ai_automation_logs") || [];
  const row = {
    id: `aiaud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    ...entry
  };
  const next = [row, ...existing].slice(0, 500);
  await dbSavePlatformSetting(sql, "ai_automation_logs", next).catch(() => {
  });
  return row;
}
__name(appendAutomationLog, "appendAutomationLog");
async function recordAiChatTurn(sql, settings, turn) {
  if (!settings.chatHistory.allowChatHistoryAccess) return;
  const existing = await dbGetPlatformSetting(sql, "ai_chat_sessions") || [];
  const entry = {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    ...turn,
    content: String(turn.content || "").slice(0, 4e3)
  };
  const next = [entry, ...existing].slice(0, 400);
  await dbSavePlatformSetting(sql, "ai_chat_sessions", next).catch(() => {
  });
}
__name(recordAiChatTurn, "recordAiChatTurn");
function getUnsubscribeSecret(env) {
  return env.UNSUBSCRIBE_SECRET?.trim() || env.SUPER_ADMIN_BOOTSTRAP_SECRET?.trim() || env.GOOGLE_SCRIPT_SECRET?.trim() || "rudraatma-promo-unsubscribe-hmac-key";
}
__name(getUnsubscribeSecret, "getUnsubscribeSecret");
function toBase64Url(input) {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(toBase64Url, "toBase64Url");
function fromBase64Url(token) {
  let b64 = token.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
__name(fromBase64Url, "fromBase64Url");
async function ensureUserUnsubscribeToken(env, user) {
  const email = user.email.trim().toLowerCase();
  const payload = `${user.id}:${email}`;
  const sig = (await hmacSha256Hex(getUnsubscribeSecret(env), payload)).slice(0, 24);
  return toBase64Url(`${email}|${sig}`);
}
__name(ensureUserUnsubscribeToken, "ensureUserUnsubscribeToken");
async function verifyUnsubscribeToken(env, sql, token) {
  try {
    const decoded = fromBase64Url(token);
    const [email, sig] = decoded.split("|");
    if (!email || !sig) return null;
    const user = await dbGetUserByEmail(sql, email);
    if (!user) return null;
    const expectedToken = await ensureUserUnsubscribeToken(env, user);
    const expectedSig = fromBase64Url(expectedToken).split("|")[1];
    if (!expectedSig || !timingSafeEqualStr(sig, expectedSig)) return null;
    return user;
  } catch {
    return null;
  }
}
__name(verifyUnsubscribeToken, "verifyUnsubscribeToken");
var TEST_USER_IDS = /* @__PURE__ */ new Set(["usr_demo_8821", "usr_admin_001"]);
var TEST_EMAILS = /* @__PURE__ */ new Set(["demo@rudraatmamusic.com", "admin@rudraatmamusic.com"]);
function isTestOrDemoEmail(email) {
  if (!email) return false;
  const norm = email.trim().toLowerCase();
  if (TEST_EMAILS.has(norm)) return true;
  if (/^(demo|test|sandbox)[+._-]?.*@/i.test(norm)) return true;
  if (/@(example\.com|test\.local|mailinator\.com)$/i.test(norm)) return true;
  return false;
}
__name(isTestOrDemoEmail, "isTestOrDemoEmail");
function isTestOrDemoUser(u) {
  if (!u) return false;
  if (u.isTestUser === true || u.isDemo === true) return true;
  if (u.id && TEST_USER_IDS.has(u.id)) return true;
  if (isTestOrDemoEmail(u.email)) return true;
  return false;
}
__name(isTestOrDemoUser, "isTestOrDemoUser");
function isTestOrDemoOrder(o, testUserIds) {
  if (!o) return false;
  if (o.isTestMode === true && /^order_(demo|test|sim)_/i.test(String(o.orderId || ""))) return true;
  const oid = String(o.orderId || "");
  const pid = String(o.paymentId || "");
  if (/^order_(demo|test|sim)_/i.test(oid) || /^pay_(demo|test)_/i.test(pid)) return true;
  if (testUserIds.has(o.userId)) return true;
  if (isTestOrDemoEmail(o.userEmail)) return true;
  return false;
}
__name(isTestOrDemoOrder, "isTestOrDemoOrder");

// src/routes/ai.ts
var aiRoutes = new Hono3();
function getExtLower2(filename) {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}
__name(getExtLower2, "getExtLower");
function mapDecisionToRiskLevel(decision, riskScore = 0) {
  if (!decision) return "PENDING";
  if (riskScore >= 65 || decision === "rejected") return "HIGH";
  if (riskScore >= 25 || decision === "flagged_for_review" || decision === "manual_review_required") return "MEDIUM";
  return "LOW";
}
__name(mapDecisionToRiskLevel, "mapDecisionToRiskLevel");
aiRoutes.get("/api/ai/releases/:releaseId/status", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const releaseId = c.req.param("releaseId");
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found) return c.json({ error: "Release not found." }, 404);
  if (found.userId !== user.id && user.role !== "SUPER_ADMIN" && user.role !== "admin") {
    return c.json({ error: "Access forbidden." }, 403);
  }
  const [jobs, aiResult, appeals] = await Promise.all([
    dbListAiJobs(sql, 200),
    dbGetLatestAiResult(sql, releaseId),
    dbListAppeals(sql, { releaseId })
  ]);
  const latestJob = jobs.find((j) => j.releaseId === releaseId) || null;
  const relAppeals = appeals.filter((a2) => a2.releaseId === releaseId);
  let stage = latestJob?.status === "completed" ? "Admin Review" : latestJob?.status === "processing" ? "AI Audio & Metadata Analysis" : "Release Submitted";
  let progress = latestJob?.status === "completed" ? 85 : latestJob?.status === "processing" ? 50 : 20;
  if (found.release.status === "Approved" || found.release.status === "Live" || found.release.status === "Distributed") {
    stage = "Approved";
    progress = 100;
  } else if (found.release.status === "Rejected") {
    stage = "Rejected";
    progress = 100;
  }
  let userMessage = "Your release has been submitted successfully.";
  if (latestJob?.status === "processing") {
    userMessage = "Our AI system is analyzing your audio and release information.";
  } else if (stage === "Admin Review") {
    userMessage = aiResult && aiResult.riskScore < 25 ? "Your release has passed preliminary AI checks and is awaiting final verification." : "Your release is awaiting manual verification by our distribution desk.";
  } else if (found.release.status === "Action Required" || found.release.status === "Changes Requested") {
    userMessage = "Your release requires additional documentation or metadata corrections.";
  } else if (found.release.status === "Approved" || found.release.status === "Live" || found.release.status === "Distributed") {
    userMessage = "Your release has been approved for distribution.";
  } else if (found.release.status === "Rejected") {
    userMessage = "Your release was not approved. Review the explanation below to fix or submit an appeal.";
  }
  return c.json({
    releaseId,
    releaseStatus: found.release.status,
    stage,
    progress,
    jobStatus: latestJob?.status || "none",
    userMessage,
    rejectionReason: found.release.adminRejectReason || null,
    changesRequired: found.release.adminChangesRequired || null,
    audioTechnicalWarnings: (aiResult?.findings || []).filter((f) => f.category === "audio").map((f) => f.description),
    missingInformationReport: (aiResult?.findings || []).filter((f) => f.category === "metadata").map((f) => f.description),
    aiResult,
    appealsCount: relAppeals.length,
    latestAppeal: relAppeals[0] || null
  });
});
aiRoutes.post("/api/ai/upload/lyrics", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = formData?.get("file") || formData?.get("lyrics");
  const file = rawFile && typeof rawFile !== "string" && typeof rawFile.arrayBuffer === "function" ? rawFile : null;
  if (!file) return c.json({ error: "No lyrics file uploaded." }, 400);
  const ext = getExtLower2(file.name);
  const allowedMimes = ["text/plain", "application/pdf", "application/octet-stream"];
  if (!allowedMimes.includes(file.type) && ![".txt", ".lrc", ".pdf"].includes(ext)) {
    return c.json({ error: "Only .txt, .lrc, or .pdf lyrics documents are supported." }, 400);
  }
  if (file.size > 5 * 1024 * 1024) {
    return c.json({ error: "Lyrics document must be under 5MB." }, 400);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const stored = await saveUploadedMedia(
    c.env,
    c.get("sql"),
    {
      userId: user.id,
      category: "lyrics",
      originalName: file.name || `lyrics${ext || ".txt"}`,
      mimeType: file.type || "text/plain",
      bytes
    },
    c.get("fetcher")
  );
  const extractedText = ext === ".txt" || ext === ".lrc" ? new TextDecoder().decode(bytes).slice(0, 1e4) : void 0;
  return c.json({ success: true, fileId: stored.id, fileUrl: stored.fileUrl, fileName: stored.fileName, extractedText });
});
aiRoutes.post("/api/ai/upload/evidence", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = formData?.get("file") || formData?.get("evidence");
  const file = rawFile && typeof rawFile !== "string" && typeof rawFile.arrayBuffer === "function" ? rawFile : null;
  if (!file) return c.json({ error: "No document file uploaded." }, 400);
  const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (!allowed.includes(file.type)) {
    return c.json({ error: "Only JPG, PNG, WebP, or PDF licensing documents are accepted (max 5MB)." }, 400);
  }
  if (file.size > 5 * 1024 * 1024) {
    return c.json({ error: "Evidence file must be under 5MB." }, 400);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const stored = await saveUploadedMedia(
    c.env,
    c.get("sql"),
    {
      userId: user.id,
      category: "evidence",
      originalName: file.name || "evidence.pdf",
      mimeType: file.type,
      bytes
    },
    c.get("fetcher")
  );
  return c.json({ success: true, fileId: stored.id, fileUrl: stored.fileUrl, fileName: stored.fileName });
});
aiRoutes.get("/api/ai/evidence/:fileId", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const fileId = c.req.param("fileId");
  const appeals = await dbListAppeals(sql, { userId: user.id });
  const ownsEvidence = appeals.some(
    (a2) => a2.userId === user.id && Array.isArray(a2.evidenceUrls) && a2.evidenceUrls.some((f) => typeof f === "string" ? f.includes(fileId) : f?.fileId === fileId)
  );
  if (user.role !== "SUPER_ADMIN" && !ownsEvidence) {
    return c.json({ error: "Access forbidden to licensing evidence document." }, 403);
  }
  const stored = await getStoredMedia(c.env, sql, fileId, c.get("fetcher"));
  if (!stored) return c.json({ error: "Evidence file not found." }, 404);
  return new Response(stored.bytes, {
    status: 200,
    headers: {
      "Content-Type": stored.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(stored.originalName)}"`,
      "Cache-Control": "no-store"
    }
  });
});
aiRoutes.post("/api/ai/releases/:releaseId/appeal", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const releaseId = c.req.param("releaseId");
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found || found.userId !== user.id) {
    return c.json({ error: "Release not found." }, 404);
  }
  const { explanation, reason, correctedMetadata, evidenceFiles } = await parseJsonBody(c);
  if (!explanation || !String(explanation).trim()) {
    return c.json({ error: "Ownership explanation is required to submit an appeal." }, 400);
  }
  const appeal = {
    id: `apl_${Date.now()}_${randomHex(3)}`,
    releaseId,
    userId: user.id,
    reason: String(reason || "Ownership Verification Appeal").trim(),
    explanation: String(explanation).trim(),
    correctedMetadata: correctedMetadata || null,
    evidenceUrls: Array.isArray(evidenceFiles) ? evidenceFiles : [],
    status: "Pending",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  await dbSaveAppeal(sql, appeal);
  const prevStatus = found.release.status;
  found.release.status = "Under Review";
  await dbSaveDashboard(sql, user.id, found.dashboard);
  await Promise.all([
    dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: user.id,
      actorType: user.role,
      actorEmail: user.email,
      previousStatus: prevStatus,
      newStatus: "Under Review",
      action: "APPEAL_SUBMITTED",
      reason: appeal.explanation.slice(0, 300)
    }),
    dbSaveAiAuditLog(sql, {
      id: `aia_${Date.now()}_${randomHex(2)}`,
      releaseId,
      actor: user.email,
      eventType: "APPEAL_SUBMITTED",
      message: `User submitted appeal ${appeal.id}`
    })
  ]);
  return c.json({ success: true, appeal });
});
aiRoutes.post("/api/ai/releases/:releaseId/resubmit", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const releaseId = c.req.param("releaseId");
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found || found.userId !== user.id) {
    return c.json({ error: "Release not found." }, 404);
  }
  const { title, artist, lyrics, rightsConfirmed, rightsDeclarations } = await parseJsonBody(c);
  const prevStatus = found.release.status;
  if (title) found.release.title = String(title).trim();
  if (artist) found.release.artist = String(artist).trim();
  if (typeof lyrics === "string") found.release.lyrics = lyrics;
  if (typeof rightsConfirmed === "boolean") found.release.rightsConfirmed = rightsConfirmed;
  if (rightsDeclarations) found.release.rightsDeclarations = rightsDeclarations;
  found.release.status = "Submitted";
  found.release.adminRejectReason = void 0;
  found.release.adminChangesRequired = void 0;
  found.release.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  await dbSaveDashboard(sql, user.id, found.dashboard);
  await dbSaveReviewHistory(sql, {
    id: `revh_${Date.now()}_${randomHex(2)}`,
    releaseId,
    userId: user.id,
    actorType: user.role,
    actorEmail: user.email,
    previousStatus: prevStatus,
    newStatus: "Submitted",
    action: "CORRECTED_RESUBMISSION",
    reason: "User submitted corrected release details for re-evaluation."
  });
  const pipeline = await runAiCompliancePipeline(
    c.env,
    sql,
    { release: found.release, userId: user.id, triggerType: "resubmit" },
    c.get("fetcher")
  );
  return c.json({ success: true, release: found.release, job: pipeline.job, aiResult: pipeline.result });
});
aiRoutes.get("/api/ai/releases/:releaseId/report", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const releaseId = c.req.param("releaseId");
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found) return c.json({ error: "Release not found." }, 404);
  if (found.userId !== user.id && user.role !== "SUPER_ADMIN" && user.role !== "admin") {
    return c.json({ error: "Access forbidden." }, 403);
  }
  const [report, history] = await Promise.all([
    dbGetLatestComplianceReport(sql, releaseId),
    dbListReviewHistory(sql, releaseId)
  ]);
  if (!report) {
    return c.json({ error: "Compliance report is not ready yet." }, 404);
  }
  const fullReport = {
    ...report,
    reviewHistory: history
  };
  if (user.role !== "SUPER_ADMIN" && user.role !== "admin") {
    fullReport.duplicateAudit = {
      status: report.duplicateAudit?.duplicateMatches?.length ? "DUPLICATE_CHECKED" : "CLEAR",
      matchesCount: report.duplicateAudit?.duplicateMatches?.length || 0,
      note: "Detailed internal reference records are restricted to compliance administrators."
    };
  }
  return new Response(JSON.stringify(fullReport, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="Rudraatma_Compliance_Report_${releaseId}.json"`
    }
  });
});
aiRoutes.get("/api/super-admin/ai/overview", requireSuperAdmin, async (c) => {
  const includeTest = c.req.query("includeTest") === "true";
  const sql = c.get("sql");
  const [users, jobs, results] = await Promise.all([
    dbListUsers(sql),
    dbListAiJobs(sql, 300),
    dbListAiResults(sql, 300)
  ]);
  const testUserIds = new Set(users.filter((u) => isTestOrDemoUser(u)).map((u) => u.id));
  const filteredResults = results.filter((r) => includeTest || !testUserIds.has(r.userId));
  const filteredJobs = jobs.filter((j) => includeTest || !testUserIds.has(j.userId));
  let completedDurations = 0;
  let completedCount = 0;
  for (const j of filteredJobs) {
    if (j.status === "completed" && j.startedAt && j.completedAt) {
      completedDurations += new Date(j.completedAt).getTime() - new Date(j.startedAt).getTime();
      completedCount++;
    }
  }
  return c.json({
    stats: {
      totalAiScans: filteredJobs.length,
      pendingAiReviews: filteredResults.filter((r) => r.decision === "flagged_for_review" || r.decision === "manual_review_required").length,
      lowRiskReleases: filteredResults.filter((r) => r.riskScore < 25).length,
      mediumRiskReleases: filteredResults.filter((r) => r.riskScore >= 25 && r.riskScore < 65).length,
      highRiskReleases: filteredResults.filter((r) => r.riskScore >= 65).length,
      approvedReleases: filteredResults.filter((r) => r.decision === "auto_approved").length,
      rejectedReleases: filteredResults.filter((r) => r.decision === "rejected").length,
      failedScans: filteredJobs.filter((j) => j.status === "failed").length,
      avgReviewTimeSec: completedCount > 0 ? Math.round(completedDurations / completedCount / 1e3) : 0,
      potentialCopyrightMatches: filteredResults.filter((r) => r.copyrightStatus !== "clear").length
    }
  });
});
aiRoutes.get("/api/super-admin/ai/reviews", requireSuperAdmin, async (c) => {
  const riskFilter = String(c.req.query("risk") || "all").toUpperCase();
  const q = String(c.req.query("q") || "").trim().toLowerCase();
  const includeTest = c.req.query("includeTest") === "true";
  const sql = c.get("sql");
  const [users, dashboards, jobs, results, appeals] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListAiJobs(sql, 300),
    dbListAiResults(sql, 300),
    dbListAppeals(sql)
  ]);
  const dashMap = new Map(dashboards.map((d2) => [d2.userId, d2.data]));
  const items = [];
  for (const u of users) {
    if (u.role === "SUPER_ADMIN") continue;
    if (!includeTest && isTestOrDemoUser(u)) continue;
    const dash = dashMap.get(u.id);
    for (const rel of dash?.releases || []) {
      const aiRes = results.find((r) => r.releaseId === rel.id);
      const latestJob = jobs.find((j) => j.releaseId === rel.id);
      const relAppeals = appeals.filter((a2) => a2.releaseId === rel.id);
      const riskLevel = mapDecisionToRiskLevel(aiRes?.decision, aiRes?.riskScore || 0);
      const row = {
        releaseId: rel.id,
        title: rel.title,
        artist: rel.artist,
        userId: u.id,
        userEmail: u.email,
        submittedAt: rel.submittedAt,
        releaseStatus: rel.status,
        durationSec: 0,
        riskLevel,
        riskScore: aiRes?.riskScore ?? null,
        acoustIdStatus: aiRes?.copyrightStatus === "possible_match" || aiRes?.copyrightStatus === "high_risk" ? "MATCH_FOUND" : aiRes ? "CLEAR" : "NOT_SCANNED",
        acoustIdMatchesCount: 0,
        duplicateCount: (aiRes?.findings || []).filter((f) => f.category === "duplicate").length,
        metadataStatus: aiRes ? aiRes.metadataScore >= 80 ? "PASS" : "NEEDS_CORRECTION" : "PENDING",
        audioQualityValid: aiRes ? aiRes.audioComplianceScore >= 70 : null,
        recommendedDecision: aiRes?.recommendedAction || "ADMIN REVIEW REQUIRED",
        finalDecision: rel.status === "Approved" ? "APPROVED" : rel.status === "Rejected" ? "REJECTED" : "PENDING",
        jobStatus: latestJob?.status || "none",
        jobStage: latestJob?.status === "completed" ? "Completed" : "Pending",
        pendingAppeals: relAppeals.filter((a2) => String(a2.status).toLowerCase() === "pending").length
      };
      if (riskFilter !== "ALL" && row.riskLevel !== riskFilter) continue;
      if (q && !row.title.toLowerCase().includes(q) && !row.artist.toLowerCase().includes(q) && !row.userEmail.toLowerCase().includes(q) && !row.releaseId.toLowerCase().includes(q)) {
        continue;
      }
      items.push(row);
    }
  }
  items.sort((a2, b2) => new Date(b2.submittedAt || 0).getTime() - new Date(a2.submittedAt || 0).getTime());
  return c.json({ reviews: items });
});
aiRoutes.get("/api/super-admin/ai/reviews/:releaseId", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const releaseId = c.req.param("releaseId");
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found) return c.json({ error: "Release not found." }, 404);
  const [users, aiResult, report, history, appeals] = await Promise.all([
    dbListUsers(sql),
    dbGetLatestAiResult(sql, releaseId),
    dbGetLatestComplianceReport(sql, releaseId),
    dbListReviewHistory(sql, releaseId),
    dbListAppeals(sql, { releaseId })
  ]);
  const owner = users.find((u) => u.id === found.userId);
  return c.json({
    release: found.release,
    owner: owner ? { id: owner.id, fullName: owner.fullName, email: owner.email } : null,
    aiResult,
    report,
    history,
    appeals: appeals.filter((a2) => a2.releaseId === releaseId)
  });
});
aiRoutes.post("/api/super-admin/ai/reviews/:releaseId/action", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const releaseId = c.req.param("releaseId");
  const { action, reason, notes, appealId, appealDecision } = await parseJsonBody(c);
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found) return c.json({ error: "Release not found." }, 404);
  if (found.userId === admin.id && ["approve", "override_approve", "reject", "override_reject", "review_appeal"].includes(action)) {
    return c.json({ error: "Administrators cannot review or override their own releases." }, 403);
  }
  const prevStatus = found.release.status;
  if (action === "rerun_scan") {
    const pipeline = await runAiCompliancePipeline(
      c.env,
      sql,
      { release: found.release, userId: found.userId, triggerType: "manual_rerun" },
      c.get("fetcher")
    );
    await dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: found.userId,
      actorType: "SUPER_ADMIN",
      actorEmail: admin.email,
      previousStatus: prevStatus,
      newStatus: found.release.status,
      action: "RERUN_AI_SCAN",
      reason: "Super Admin triggered a fresh AI compliance scan."
    });
    return c.json({ success: true, job: pipeline.job, aiResult: pipeline.result });
  }
  if (action === "add_note") {
    found.release.adminReviewNotes = String(notes || "").trim();
    await dbSaveDashboard(sql, found.userId, found.dashboard);
    await dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: found.userId,
      actorType: "SUPER_ADMIN",
      actorEmail: admin.email,
      previousStatus: prevStatus,
      newStatus: found.release.status,
      action: "INTERNAL_NOTE_ADDED",
      reason: String(notes || "").trim()
    });
    return c.json({ success: true });
  }
  if (action === "review_appeal" && appealId) {
    const appeals = await dbListAppeals(sql, { releaseId });
    const appeal = appeals.find((a2) => a2.id === appealId);
    if (!appeal) return c.json({ error: "Appeal not found." }, 404);
    appeal.status = appealDecision === "approve" ? "Approved" : "Rejected";
    appeal.adminResponse = String(reason || notes || "").trim();
    appeal.reviewedBy = admin.email;
    appeal.reviewedAt = (/* @__PURE__ */ new Date()).toISOString();
    await dbSaveAppeal(sql, appeal);
    found.release.status = appealDecision === "approve" ? "Approved" : "Rejected";
    if (appealDecision === "approve") found.release.adminRejectReason = void 0;
    else found.release.adminRejectReason = appeal.adminResponse || "Appeal rejected by compliance review.";
    await dbSaveDashboard(sql, found.userId, found.dashboard);
    await dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: found.userId,
      actorType: "SUPER_ADMIN",
      actorEmail: admin.email,
      previousStatus: prevStatus,
      newStatus: found.release.status,
      action: `APPEAL_${appeal.status.toUpperCase()}`,
      reason: appeal.adminResponse
    });
    return c.json({ success: true, appeal, releaseStatus: found.release.status });
  }
  if (action === "approve" || action === "override_approve") {
    found.release.status = "Approved";
    found.release.lastReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
    found.release.reviewedByEmail = admin.email;
    found.release.adminReviewNotes = String(notes || reason || "Approved by Super Admin");
    found.release.adminRejectReason = void 0;
    found.release.adminChangesRequired = void 0;
  } else if (action === "reject" || action === "override_reject") {
    if (!reason || !String(reason).trim()) {
      return c.json({ error: "A rejection reason is required." }, 400);
    }
    found.release.status = "Rejected";
    found.release.lastReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
    found.release.reviewedByEmail = admin.email;
    found.release.adminRejectReason = String(reason).trim();
  } else if (action === "request_corrections" || action === "request_rights_docs") {
    if (!reason || !String(reason).trim()) {
      return c.json({ error: "Please specify the required corrections or rights documents." }, 400);
    }
    found.release.status = "Action Required";
    found.release.lastReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
    found.release.reviewedByEmail = admin.email;
    found.release.adminChangesRequired = String(reason).trim();
  } else {
    return c.json({ error: "Invalid AI review action." }, 400);
  }
  await dbSaveDashboard(sql, found.userId, found.dashboard);
  const notif = {
    id: `ainotif_${Date.now()}_${randomHex(3)}`,
    recipient_user_id: found.userId,
    release_id: releaseId,
    notification_type: found.release.status === "Approved" ? "approved" : found.release.status === "Rejected" ? "rejected" : "changes_requested",
    title: `Release ${found.release.status}`,
    message: reason ? `${found.release.title}: ${reason}` : `Your release "${found.release.title}" status is now ${found.release.status}.`,
    admin_reason: String(reason || notes || ""),
    release_title: found.release.title,
    artist_name: found.release.artist,
    created_at: (/* @__PURE__ */ new Date()).toISOString(),
    expires_at: Date.now() + 72 * 3600 * 1e3
  };
  await Promise.all([
    dbSaveNotification(sql, notif),
    dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: found.userId,
      actorType: "SUPER_ADMIN",
      actorEmail: admin.email,
      previousStatus: prevStatus,
      newStatus: found.release.status,
      action: String(action).toUpperCase(),
      reason: String(reason || notes || "")
    }),
    dbSaveAiAuditLog(sql, {
      id: `aia_${Date.now()}_${randomHex(2)}`,
      releaseId,
      actor: admin.email,
      eventType: String(action).toUpperCase(),
      message: `${found.release.title}: ${prevStatus} -> ${found.release.status}`
    })
  ]);
  return c.json({ success: true, release: found.release });
});
aiRoutes.get("/api/super-admin/ai/settings", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const raw2 = await dbGetAiSettings(sql);
  const settings = mergeAiServiceSettings(raw2);
  let dbConnected = false;
  try {
    await sql.query("SELECT 1");
    dbConnected = true;
  } catch {
    dbConnected = false;
  }
  return c.json({
    settings,
    integrations: {
      gemini: c.env.GEMINI_API_KEY?.trim() ? "Connected" : "Not Configured",
      acoustid: c.env.ACOUSTID_API_KEY?.trim() ? "Connected" : "Not Configured",
      chromaprint: "Not Installed (Workers Isolate)",
      ffmpeg: "Not Installed (Workers Isolate)",
      database: dbConnected ? "Connected" : "Error",
      storage: getStorageProviderName(c.env).toUpperCase()
    }
  });
});
aiRoutes.put("/api/super-admin/ai/settings", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const existing = mergeAiServiceSettings(await dbGetAiSettings(sql));
  const next = mergeAiServiceSettings({ ...existing, ...body });
  if (typeof body.aiReviewEnabled === "boolean") next.aiAutoReviewEnabled = body.aiReviewEnabled;
  if (typeof body.activeModel === "string") next.geminiModel = body.activeModel;
  await dbSaveAiSettings(sql, next);
  await dbSaveAiAuditLog(sql, {
    id: `aia_${Date.now()}_${randomHex(2)}`,
    actor: admin.email,
    eventType: "AI_SETTINGS_UPDATED",
    message: `Updated AI settings (autoReview=${next.aiAutoReviewEnabled}, model=${next.geminiModel})`
  });
  return c.json({ success: true, settings: next });
});
aiRoutes.post("/api/super-admin/ai/test-connection", requireSuperAdmin, async (c) => {
  const { service } = await parseJsonBody(c);
  const svc = String(service || "").toLowerCase();
  const fetcher = c.get("fetcher");
  if (svc === "gemini") {
    if (!c.env.GEMINI_API_KEY?.trim()) {
      return c.json({ service: "gemini", ok: false, status: "Not Configured", message: "GEMINI_API_KEY secret is not configured." });
    }
    try {
      const r = await callGeminiJson(
        c.env,
        c.get("sql"),
        { prompt: 'Reply with strict JSON {"ok": true}', feature: "connection_test" },
        fetcher
      );
      return c.json({ service: "gemini", ok: true, status: "Connected", message: `Gemini API responded (${r.model}).` });
    } catch (err) {
      return c.json({ service: "gemini", ok: false, status: "Error", message: err?.message || "Gemini test failed." });
    }
  }
  if (svc === "acoustid") {
    const key = c.env.ACOUSTID_API_KEY?.trim();
    if (!key) {
      return c.json({ service: "acoustid", ok: false, status: "Not Configured", message: "ACOUSTID_API_KEY is not set." });
    }
    try {
      const r = await fetcher(`https://api.acoustid.org/v2/lookup?client=${encodeURIComponent(key)}&duration=10&fingerprint=test`);
      const data = await r.json();
      if (data?.error?.code === 4) {
        return c.json({ service: "acoustid", ok: false, status: "Error", message: "Invalid AcoustID client key." });
      }
      return c.json({ service: "acoustid", ok: true, status: "Connected", message: "AcoustID API reachable and key accepted." });
    } catch (err) {
      return c.json({ service: "acoustid", ok: false, status: "Error", message: err?.message || "AcoustID lookup error." });
    }
  }
  if (svc === "chromaprint" || svc === "ffmpeg") {
    return c.json({
      service: svc,
      ok: false,
      status: "Not Supported In Workers Isolate",
      message: `${svc} native binary cannot run inside Cloudflare Workers V8 isolates; use SHA-256 internal duplicate checks or an external microservice.`
    });
  }
  if (svc === "database") {
    try {
      await c.get("sql").query("SELECT 1");
      return c.json({ service: "database", ok: true, status: "Connected", message: "Neon PostgreSQL connection healthy." });
    } catch (err) {
      return c.json({ service: "database", ok: false, status: "Error", message: err?.message || "Database error." });
    }
  }
  if (svc === "storage") {
    const provider = getStorageProviderName(c.env);
    return c.json({ service: "storage", ok: true, status: "Connected", message: `Active storage provider: ${provider.toUpperCase()}` });
  }
  return c.json({ error: "Unknown service name." }, 400);
});
aiRoutes.get("/api/super-admin/ai/jobs", requireSuperAdmin, async (c) => {
  return c.json({ jobs: await dbListAiJobs(c.get("sql"), 100) });
});
aiRoutes.get("/api/super-admin/ai/logs", requireSuperAdmin, async (c) => {
  return c.json({ logs: await dbListAiAuditLogs(c.get("sql"), 150) });
});
async function getEligiblePromoRecipientsFromSql(sql, segment, specificEmails, includeTestUsers = true) {
  const [users, dashboards] = await Promise.all([dbListUsers(sql), dbListDashboards(sql)]);
  const dashMap = new Map(dashboards.map((d2) => [d2.userId, d2.data]));
  const specificSet = new Set((specificEmails || []).map((e) => String(e || "").trim().toLowerCase()).filter(Boolean));
  const eligible = [];
  let skippedOptOutCount = 0;
  let skippedInactiveCount = 0;
  for (const u of users) {
    if (u.role === "SUPER_ADMIN") continue;
    if (!includeTestUsers && isTestOrDemoUser(u)) continue;
    if (!u.isActive || u.accountStatus === "suspended" || u.accountStatus === "terminated") {
      skippedInactiveCount++;
      continue;
    }
    const dash = dashMap.get(u.id);
    const hasActiveSub = dash?.subscription?.status === "active" || Boolean(u.selectedPlanId && u.selectedPlanId !== "free");
    const isApprovedArtist = String(u.artistProfileStatus || "").toUpperCase() === "APPROVED";
    let inSegment = false;
    if (segment === "all_eligible") inSegment = true;
    else if (segment === "active_subscribers") inSegment = hasActiveSub;
    else if (segment === "free_users") inSegment = !hasActiveSub;
    else if (segment === "approved_artists") inSegment = isApprovedArtist;
    else if (segment === "specific_emails") inSegment = specificSet.has(u.email.trim().toLowerCase());
    if (!inSegment) continue;
    if (u.promoOptOut) {
      skippedOptOutCount++;
      continue;
    }
    eligible.push(u);
  }
  return { eligible, skippedOptOutCount, skippedInactiveCount };
}
__name(getEligiblePromoRecipientsFromSql, "getEligiblePromoRecipientsFromSql");
aiRoutes.get("/api/super-admin/ai-automation/settings", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const settings = await loadAiAutomationSettings(sql);
  const emailDiag = getSafeEmailDiagnostics(c.env);
  let dbConnected = false;
  try {
    await sql.query("SELECT 1");
    dbConnected = true;
  } catch {
    dbConnected = false;
  }
  return c.json({
    settings,
    integrations: {
      geminiConfigured: Boolean(c.env.GEMINI_API_KEY?.trim()),
      appsScriptConfigured: Boolean(emailDiag.configured && emailDiag.validHttpsUrl),
      databaseConnected: dbConnected,
      razorpayConfigured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim())
    }
  });
});
aiRoutes.put("/api/super-admin/ai-automation/settings", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const current = await loadAiAutomationSettings(sql);
  const next = mergeDeep(current, body);
  next.aiBehaviour.confidenceThreshold = Math.max(40, Math.min(100, Number(next.aiBehaviour.confidenceThreshold || 78)));
  next.aiBehaviour.temperature = Math.max(0, Math.min(1, Number(next.aiBehaviour.temperature ?? 0.3)));
  next.emailNotifications.dailyPromoSendCap = Math.max(1, Math.min(5e4, Number(next.emailNotifications.dailyPromoSendCap || 1e3)));
  next.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  next.updatedBy = admin.email;
  await dbSavePlatformSetting(sql, "ai_automation_settings", next);
  await appendAutomationLog(sql, {
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    permissionKey: "settings.global",
    action: "AI_AUTOMATION_SETTINGS_UPDATED",
    targetType: "settings",
    targetId: "ai_automation_settings",
    status: "SUCCESS",
    details: `Updated AI automation settings by ${admin.email}`
  });
  return c.json({ success: true, settings: next });
});
aiRoutes.post("/api/super-admin/ai-automation/pause", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const reason = String(body.reason || "Immediate Super Admin pause triggered").trim();
  const settings = await loadAiAutomationSettings(sql);
  settings.aiBehaviour.aiMasterPaused = true;
  settings.accountManagement.pauseNote = reason;
  settings.accountManagement.lastPausedAt = (/* @__PURE__ */ new Date()).toISOString();
  settings.accountManagement.lastPausedBy = admin.email;
  if (body.revokeAllSubPermissions) {
    settings.emailNotifications.allowAiPromotionalEmailAutomation = false;
    settings.emailNotifications.allowAutomaticEmailSending = false;
    settings.supportManagement.allowAiAutoReplyTickets = false;
    settings.supportManagement.allowAiSendTicketNotifications = false;
  }
  await dbSavePlatformSetting(sql, "ai_automation_settings", settings);
  await appendAutomationLog(sql, {
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    permissionKey: "aiBehaviour.aiMasterPaused",
    action: "AI_AUTOMATION_PAUSED",
    targetType: "automation_control",
    targetId: "master_switch",
    status: "SUCCESS",
    details: reason
  });
  return c.json({ success: true, settings });
});
aiRoutes.post("/api/super-admin/ai-automation/resume", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const settings = await loadAiAutomationSettings(sql);
  settings.aiBehaviour.aiMasterPaused = false;
  settings.aiBehaviour.aiEnabled = true;
  settings.accountManagement.pauseNote = "";
  await dbSavePlatformSetting(sql, "ai_automation_settings", settings);
  await appendAutomationLog(sql, {
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    permissionKey: "aiBehaviour.aiMasterPaused",
    action: "AI_AUTOMATION_RESUMED",
    targetType: "automation_control",
    targetId: "master_switch",
    status: "SUCCESS",
    details: "Super Admin resumed master AI Automation engine."
  });
  return c.json({ success: true, settings });
});
aiRoutes.get("/api/super-admin/ai-automation/overview", requireSuperAdmin, async (c) => {
  const includeTest = c.req.query("includeTest") === "true";
  const sql = c.get("sql");
  const [users, dashboards, settings, campaigns, logs] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    loadAiAutomationSettings(sql),
    dbGetPlatformSetting(sql, "promo_email_campaigns"),
    dbGetPlatformSetting(sql, "ai_automation_logs")
  ]);
  const dashMap = new Map(dashboards.map((d2) => [d2.userId, d2.data]));
  const campList = Array.isArray(campaigns) ? campaigns : [];
  const logList = Array.isArray(logs) ? logs : [];
  let totalRegisteredUsers = 0, promoOptOutUsers = 0, totalTickets = 0, pendingTickets = 0, resolvedTickets = 0, escalatedTickets = 0, aiGeneratedReplies = 0, aiPendingDraftApprovals = 0;
  for (const u of users) {
    if (u.role === "SUPER_ADMIN") continue;
    if (!includeTest && isTestOrDemoUser(u)) continue;
    totalRegisteredUsers++;
    if (u.promoOptOut) promoOptOutUsers++;
    const dash = dashMap.get(u.id);
    for (const t of dash?.tickets || []) {
      totalTickets++;
      if (t.status === "Resolved") resolvedTickets++;
      else pendingTickets++;
      if (t.escalatedToSuperAdmin) escalatedTickets++;
      if (t.aiDraftStatus === "AUTO_SENT" || t.aiDraftStatus === "APPROVED_AND_SENT") aiGeneratedReplies++;
      if (t.aiDraftStatus === "PENDING_APPROVAL") aiPendingDraftApprovals++;
    }
  }
  let promoEmailsSent = 0, promoEmailsFailed = 0, promoEmailsPending = 0;
  for (const camp of campList) {
    promoEmailsSent += Number(camp.stats?.deliveredCount || 0);
    promoEmailsFailed += Number(camp.stats?.failedCount || 0);
    if (["SCHEDULED", "PENDING_APPROVAL", "APPROVED"].includes(camp.status)) {
      promoEmailsPending += Number(camp.stats?.pendingCount || 0);
    }
  }
  return c.json({
    metrics: {
      totalRegisteredUsers,
      promoEligibleUsers: Math.max(0, totalRegisteredUsers - promoOptOutUsers),
      promoOptOutUsers,
      totalTickets,
      pendingTickets,
      resolvedTickets,
      escalatedTickets,
      aiGeneratedReplies,
      aiPendingDraftApprovals,
      totalCampaigns: campList.length,
      promoEmailsSent,
      promoEmailsFailed,
      promoEmailsPending
    },
    statusSummary: {
      aiMasterPaused: settings.aiBehaviour.aiMasterPaused,
      aiEnabled: settings.aiBehaviour.aiEnabled,
      promoAutomationEnabled: settings.emailNotifications.allowAiPromotionalEmailAutomation,
      autoEmailSendingEnabled: settings.emailNotifications.allowAutomaticEmailSending,
      ticketAutoReplyEnabled: settings.supportManagement.allowAiAutoReplyTickets,
      ticketEscalationEnabled: settings.supportManagement.allowAiEscalateTickets
    },
    recentActions: logList.slice(0, 20)
  });
});
aiRoutes.get("/api/super-admin/ai-automation/campaigns", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const [campaignsRaw, settings] = await Promise.all([
    dbGetPlatformSetting(sql, "promo_email_campaigns"),
    loadAiAutomationSettings(sql)
  ]);
  const campaigns = Array.isArray(campaignsRaw) ? campaignsRaw : [];
  const cutoff = Date.now() - 24 * 3600 * 1e3;
  let dailySentLast24h = 0;
  for (const camp of campaigns) {
    for (const r of camp.recipientResults || []) {
      if (r.status === "delivered" && r.sentAt && new Date(r.sentAt).getTime() >= cutoff) dailySentLast24h++;
    }
  }
  return c.json({
    campaigns,
    dailySentLast24h,
    dailyCap: settings.emailNotifications.dailyPromoSendCap
  });
});
aiRoutes.post("/api/super-admin/ai-automation/campaigns/preview", requireSuperAdmin, async (c) => {
  const body = await parseJsonBody(c);
  const websiteUrl = (c.env.FRONTEND_URL || c.env.APP_URL || "https://rudraatmamusicdistribution.online").trim().replace(/\/+$/, "");
  const rendered = buildPromotionalEmailTemplate({
    subject: String(body.subject || "Rudraatma Music Distribution Announcement"),
    headline: String(body.headline || body.subject || "Exciting Platform Update"),
    preheader: body.preheader ? String(body.preheader) : void 0,
    categoryLabel: String(body.categoryLabel || "ANNOUNCEMENT & OFFERS"),
    bodyText: String(body.bodyText || "Stay tuned for new releases, distribution tools, and artist updates."),
    ctaLabel: body.ctaLabel ? String(body.ctaLabel) : void 0,
    ctaUrl: body.ctaUrl ? String(body.ctaUrl) : void 0,
    recipientName: String(body.recipientName || "Independent Artist"),
    unsubscribeUrl: `${websiteUrl}/api/unsubscribe?token=preview-token`,
    websiteUrl
  });
  const audience = body.segment ? await getEligiblePromoRecipientsFromSql(c.get("sql"), body.segment, body.specificEmails, true) : { eligible: [], skippedOptOutCount: 0, skippedInactiveCount: 0 };
  return c.json({
    ...rendered,
    audiencePreview: {
      eligibleCount: audience.eligible.length,
      skippedOptOutCount: audience.skippedOptOutCount,
      skippedInactiveCount: audience.skippedInactiveCount
    }
  });
});
aiRoutes.post("/api/super-admin/ai-automation/campaigns/ai-draft", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const settings = await loadAiAutomationSettings(sql);
  const master = isAiMasterActive(settings);
  if (!master.allowed) return c.json({ error: master.reason }, 403);
  if (!settings.emailNotifications.allowAiPromotionalEmailAutomation) {
    return c.json({ error: "Blocked: Allow AI Promotional Email Automation is OFF." }, 403);
  }
  const body = await parseJsonBody(c);
  const cleanTopic = String(body.topic || "New Music Distribution Features & Royalty Tools").trim();
  const websiteUrl = (c.env.FRONTEND_URL || c.env.APP_URL || "https://rudraatmamusicdistribution.online").trim().replace(/\/+$/, "");
  let draft = {
    subject: `${cleanTopic} \u2014 Rudraatma Music Distribution`,
    headline: cleanTopic,
    preheader: "Important update and opportunities for Rudraatma Music Distribution artists.",
    categoryLabel: "PLATFORM ANNOUNCEMENT",
    bodyText: `We are excited to share our latest update: ${cleanTopic}.

Log in to your Rudraatma artist dashboard to explore distribution workflows and analytics.`,
    ctaLabel: "Open Artist Dashboard",
    ctaUrl: `${websiteUrl}/dashboard`
  };
  if (c.env.GEMINI_API_KEY?.trim() && settings.privacySecurity.allowExternalAiContext) {
    try {
      const ai2 = await callGeminiJson(
        c.env,
        sql,
        {
          model: settings.aiBehaviour.activeModel || "gemini-2.5-flash",
          prompt: `Create a high-trust promotional email draft for Rudraatma Music Distribution (segment: ${body.audienceSegment || "all_eligible"}). Topic: ${cleanTopic}. Return ONLY valid JSON: { "subject": string, "headline": string, "preheader": string, "categoryLabel": string, "bodyText": string, "ctaLabel": string }.`,
          feature: "promo_campaign_draft",
          actorEmail: admin.email
        },
        c.get("fetcher")
      );
      if (ai2.parsedJson) draft = { ...draft, ...ai2.parsedJson };
    } catch {
    }
  }
  return c.json({ success: true, draft });
});
aiRoutes.post("/api/super-admin/ai-automation/campaigns", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  if (!body.subject || !body.bodyText) return c.json({ error: "Subject and email body are required." }, 400);
  const segment = ["all_eligible", "active_subscribers", "free_users", "approved_artists", "specific_emails"].includes(body.segment) ? body.segment : "all_eligible";
  const [audience, settings, existingRaw] = await Promise.all([
    getEligiblePromoRecipientsFromSql(sql, segment, body.specificEmails, true),
    loadAiAutomationSettings(sql),
    dbGetPlatformSetting(sql, "promo_email_campaigns")
  ]);
  const campaigns = Array.isArray(existingRaw) ? existingRaw : [];
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const needsApproval = settings.emailNotifications.promoRequireSuperAdminApproval;
  const campaign = {
    id: `camp_${Date.now()}_${randomHex(3)}`,
    name: String(body.name || body.subject).trim(),
    subject: String(body.subject).trim(),
    headline: String(body.headline || body.subject).trim(),
    preheader: body.preheader ? String(body.preheader).trim() : "",
    categoryLabel: String(body.categoryLabel || "ANNOUNCEMENT & OFFERS").trim(),
    bodyText: String(body.bodyText).trim(),
    ctaLabel: body.ctaLabel ? String(body.ctaLabel).trim() : "",
    ctaUrl: body.ctaUrl ? String(body.ctaUrl).trim() : "",
    segment,
    specificEmails: Array.isArray(body.specificEmails) ? body.specificEmails : [],
    status: body.scheduledFor ? needsApproval ? "PENDING_APPROVAL" : "SCHEDULED" : needsApproval ? "PENDING_APPROVAL" : "DRAFT",
    scheduledFor: body.scheduledFor ? new Date(body.scheduledFor).toISOString() : null,
    createdBy: admin.email,
    createdAt: nowIso,
    updatedAt: nowIso,
    approvedBy: null,
    approvedAt: null,
    stats: {
      totalRecipients: audience.eligible.length,
      deliveredCount: 0,
      failedCount: 0,
      pendingCount: audience.eligible.length,
      skippedOptOutCount: audience.skippedOptOutCount
    },
    recipientResults: []
  };
  campaigns.unshift(campaign);
  await dbSavePlatformSetting(sql, "promo_email_campaigns", campaigns);
  return c.json({ success: true, campaign });
});
aiRoutes.put("/api/super-admin/ai-automation/campaigns/:id", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const id = c.req.param("id");
  const body = await parseJsonBody(c);
  const campaigns = await dbGetPlatformSetting(sql, "promo_email_campaigns") || [];
  const camp = campaigns.find((x2) => x2.id === id);
  if (!camp) return c.json({ error: "Campaign not found." }, 404);
  if (camp.status === "COMPLETED" || camp.status === "SENDING") {
    return c.json({ error: "Completed or active campaigns cannot be edited." }, 400);
  }
  for (const k of ["name", "subject", "headline", "preheader", "categoryLabel", "bodyText", "ctaLabel", "ctaUrl", "segment"]) {
    if (body[k] !== void 0) camp[k] = String(body[k]).trim();
  }
  if (Array.isArray(body.specificEmails)) camp.specificEmails = body.specificEmails;
  if (body.scheduledFor !== void 0) camp.scheduledFor = body.scheduledFor ? new Date(body.scheduledFor).toISOString() : null;
  const audience = await getEligiblePromoRecipientsFromSql(sql, camp.segment, camp.specificEmails, true);
  camp.stats.totalRecipients = audience.eligible.length;
  camp.stats.pendingCount = audience.eligible.length;
  camp.stats.skippedOptOutCount = audience.skippedOptOutCount;
  camp.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  await dbSavePlatformSetting(sql, "promo_email_campaigns", campaigns);
  return c.json({ success: true, campaign: camp });
});
aiRoutes.delete("/api/super-admin/ai-automation/campaigns/:id", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const campaigns = await dbGetPlatformSetting(sql, "promo_email_campaigns") || [];
  const idx = campaigns.findIndex((x2) => x2.id === c.req.param("id"));
  if (idx === -1) return c.json({ error: "Campaign not found." }, 404);
  campaigns.splice(idx, 1);
  await dbSavePlatformSetting(sql, "promo_email_campaigns", campaigns);
  return c.json({ success: true });
});
aiRoutes.post("/api/super-admin/ai-automation/campaigns/:id/approve", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const campaigns = await dbGetPlatformSetting(sql, "promo_email_campaigns") || [];
  const camp = campaigns.find((x2) => x2.id === c.req.param("id"));
  if (!camp) return c.json({ error: "Campaign not found." }, 404);
  camp.approvedBy = admin.email;
  camp.approvedAt = (/* @__PURE__ */ new Date()).toISOString();
  camp.status = camp.scheduledFor ? "SCHEDULED" : "APPROVED";
  camp.updatedAt = camp.approvedAt;
  await dbSavePlatformSetting(sql, "promo_email_campaigns", campaigns);
  return c.json({ success: true, campaign: camp });
});
aiRoutes.post("/api/super-admin/ai-automation/campaigns/:id/send", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const [campaignsRaw, settings] = await Promise.all([
    dbGetPlatformSetting(sql, "promo_email_campaigns"),
    loadAiAutomationSettings(sql)
  ]);
  const campaigns = Array.isArray(campaignsRaw) ? campaignsRaw : [];
  const camp = campaigns.find((x2) => x2.id === c.req.param("id"));
  if (!camp) return c.json({ error: "Campaign not found." }, 404);
  const master = isAiMasterActive(settings);
  if (!master.allowed) return c.json({ error: master.reason, campaign: camp }, 403);
  if (!settings.emailNotifications.allowAiPromotionalEmailAutomation || !settings.emailNotifications.allowAutomaticEmailSending) {
    return c.json({ error: "Blocked: Promotional or automatic email sending permission is OFF.", campaign: camp }, 403);
  }
  if (body.confirmSend && !camp.approvedBy) {
    camp.approvedBy = admin.email;
    camp.approvedAt = (/* @__PURE__ */ new Date()).toISOString();
  }
  if (settings.emailNotifications.promoRequireSuperAdminApproval && !camp.approvedBy) {
    camp.status = "PENDING_APPROVAL";
    await dbSavePlatformSetting(sql, "promo_email_campaigns", campaigns);
    return c.json({ error: "Super Admin approval required before sending campaign.", campaign: camp }, 403);
  }
  const audience = await getEligiblePromoRecipientsFromSql(sql, camp.segment, camp.specificEmails, true);
  const websiteUrl = (c.env.FRONTEND_URL || c.env.APP_URL || "https://rudraatmamusicdistribution.online").trim().replace(/\/+$/, "");
  const results = [];
  let deliveredCount = 0;
  let failedCount = 0;
  for (const u of audience.eligible) {
    const token = await ensureUserUnsubscribeToken(c.env, u);
    const res = await sendPromotionalEmail(
      c.env,
      sql,
      {
        email: u.email,
        recipientName: u.fullName,
        subject: camp.subject,
        headline: camp.headline,
        preheader: camp.preheader,
        categoryLabel: camp.categoryLabel,
        bodyText: camp.bodyText,
        ctaLabel: camp.ctaLabel,
        ctaUrl: camp.ctaUrl,
        unsubscribeUrl: `${websiteUrl}/api/unsubscribe?token=${encodeURIComponent(token)}`,
        campaignId: camp.id
      },
      c.get("fetcher")
    );
    if (res.delivered) {
      deliveredCount++;
      results.push({ userId: u.id, email: u.email, name: u.fullName, status: "delivered", sentAt: (/* @__PURE__ */ new Date()).toISOString() });
    } else {
      failedCount++;
      results.push({ userId: u.id, email: u.email, name: u.fullName, status: "failed", error: res.error, sentAt: (/* @__PURE__ */ new Date()).toISOString() });
    }
  }
  camp.recipientResults = results;
  camp.stats = {
    totalRecipients: audience.eligible.length,
    deliveredCount,
    failedCount,
    pendingCount: 0,
    skippedOptOutCount: audience.skippedOptOutCount
  };
  camp.dispatchedAt = (/* @__PURE__ */ new Date()).toISOString();
  camp.completedAt = camp.dispatchedAt;
  camp.updatedAt = camp.dispatchedAt;
  camp.status = failedCount > 0 ? "COMPLETED_WITH_FAILURES" : "COMPLETED";
  await dbSavePlatformSetting(sql, "promo_email_campaigns", campaigns);
  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: "PROMO_CAMPAIGN_DISPATCHED",
    entityType: "promo_campaign",
    entityId: camp.id,
    details: `Dispatched "${camp.subject}" (${deliveredCount} delivered, ${failedCount} failed)`,
    timestamp: camp.completedAt
  });
  return c.json({ success: true, campaign: camp });
});
aiRoutes.post("/api/super-admin/ai-automation/campaigns/:id/cancel", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const campaigns = await dbGetPlatformSetting(sql, "promo_email_campaigns") || [];
  const camp = campaigns.find((x2) => x2.id === c.req.param("id"));
  if (!camp) return c.json({ error: "Campaign not found." }, 404);
  camp.status = "CANCELLED";
  camp.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  await dbSavePlatformSetting(sql, "promo_email_campaigns", campaigns);
  return c.json({ success: true, campaign: camp });
});
aiRoutes.post("/api/super-admin/ai-automation/tickets/:ticketId/analyze", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const ticketId = c.req.param("ticketId");
  const settings = await loadAiAutomationSettings(sql);
  const master = isAiMasterActive(settings);
  if (!master.allowed) return c.json({ error: master.reason }, 403);
  if (!settings.supportManagement.allowAiReadSupportTickets) {
    return c.json({ error: "Blocked: Allow AI to Read Support Tickets is disabled." }, 403);
  }
  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const ticket = (row.data?.tickets || []).find((t) => t.id === ticketId);
    if (ticket) {
      const rawText = String(ticket.messages?.[0]?.text || ticket.subject || "");
      const draft = `Namaste,

Thank you for contacting Rudraatma Music Distribution regarding "${ticket.subject}". Our desk is reviewing your inquiry (${rawText.slice(0, 80)}) and will update you promptly.

Best Regards,
Rudraatma Music Support Desk`;
      ticket.aiAnalyzedAt = (/* @__PURE__ */ new Date()).toISOString();
      ticket.aiDraftReply = draft;
      ticket.aiDraftStatus = "PENDING_APPROVAL";
      await dbSaveDashboard(sql, row.userId, row.data);
      await appendAutomationLog(sql, {
        actorEmail: admin.email,
        actorRole: "SUPER_ADMIN",
        permissionKey: "supportManagement.allowAiGenerateSupportReplies",
        action: "AI_SUPPORT_DRAFT_PREPARED",
        targetType: "support_ticket",
        targetId: ticketId,
        status: "SUCCESS",
        details: `Prepared AI draft reply for ticket ${ticketId}`
      });
      return c.json({ success: true, actionTaken: "DRAFT_QUEUED_FOR_APPROVAL", ticket });
    }
  }
  return c.json({ error: "Support ticket not found." }, 404);
});
aiRoutes.post("/api/super-admin/ai-automation/tickets/:ticketId/approve-draft", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const ticketId = c.req.param("ticketId");
  const body = await parseJsonBody(c);
  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const ticket = (row.data?.tickets || []).find((t) => t.id === ticketId);
    if (ticket) {
      const textToSend = String(body.customReply || ticket.aiDraftReply || "").trim();
      if (!textToSend) return c.json({ error: "No draft reply content available to send." }, 400);
      ticket.messages = ticket.messages || [];
      ticket.messages.push({
        sender: "Rudraatma Support (AI Draft Approved by Super Admin)",
        text: textToSend,
        time: (/* @__PURE__ */ new Date()).toISOString().replace("T", " ").slice(0, 16)
      });
      ticket.aiDraftReply = textToSend;
      ticket.aiDraftStatus = "APPROVED_AND_SENT";
      ticket.status = body.status || "Resolved";
      ticket.updatedAt = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
      await dbSaveDashboard(sql, row.userId, row.data);
      await dbSaveNotification(sql, {
        id: `tckappr_${Date.now()}`,
        recipient_user_id: row.userId,
        release_id: ticket.id,
        notification_type: "approved",
        title: `Support Response \xB7 ${ticket.id}`,
        message: `Our support team responded to "${ticket.subject}".`,
        release_title: ticket.subject,
        artist_name: "Rudraatma Support",
        created_at: (/* @__PURE__ */ new Date()).toISOString(),
        expires_at: Date.now() + 72 * 3600 * 1e3
      });
      await appendAutomationLog(sql, {
        actorEmail: admin.email,
        actorRole: "SUPER_ADMIN",
        permissionKey: "supportManagement.allowAiGenerateSupportReplies",
        action: "AI_SUPPORT_DRAFT_APPROVED",
        targetType: "support_ticket",
        targetId: ticketId,
        status: "SUCCESS",
        details: `Super Admin approved & sent AI reply for ticket ${ticketId}`
      });
      return c.json({ success: true, ticket });
    }
  }
  return c.json({ error: "Support ticket not found." }, 404);
});
aiRoutes.post("/api/super-admin/ai-automation/tickets/:ticketId/reject-draft", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const ticketId = c.req.param("ticketId");
  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const ticket = (row.data?.tickets || []).find((t) => t.id === ticketId);
    if (ticket) {
      ticket.aiDraftStatus = "REJECTED";
      await dbSaveDashboard(sql, row.userId, row.data);
      return c.json({ success: true, ticket });
    }
  }
  return c.json({ error: "Support ticket not found." }, 404);
});
aiRoutes.get("/api/super-admin/ai-automation/logs", requireSuperAdmin, async (c) => {
  const statusFilter = String(c.req.query("status") || "ALL").toUpperCase();
  const q = String(c.req.query("q") || "").trim().toLowerCase();
  const logs = await dbGetPlatformSetting(c.get("sql"), "ai_automation_logs") || [];
  const filtered = logs.filter((l) => {
    if (statusFilter !== "ALL" && l.status !== statusFilter) return false;
    if (q && !String(l.actorEmail || "").toLowerCase().includes(q) && !String(l.action || "").toLowerCase().includes(q) && !String(l.details || "").toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
  return c.json({ logs: filtered.slice(0, 300), total: filtered.length });
});
aiRoutes.get("/api/super-admin/ai-automation/chat-history", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const settings = await loadAiAutomationSettings(sql);
  if (!settings.chatHistory.allowChatHistoryAccess) {
    return c.json({ error: "Chat History access is disabled in Settings -> Chat History Management." }, 403);
  }
  const q = String(c.req.query("q") || "").trim().toLowerCase();
  const turns = await dbGetPlatformSetting(sql, "ai_chat_sessions") || [];
  const filtered = turns.filter(
    (t) => !q || String(t.content || "").toLowerCase().includes(q) || String(t.actorEmail || "").toLowerCase().includes(q)
  );
  return c.json({ turns: filtered.slice(0, 200), total: filtered.length });
});
aiRoutes.delete("/api/super-admin/ai-automation/chat-history", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const existing = await dbGetPlatformSetting(sql, "ai_chat_sessions") || [];
  await dbSavePlatformSetting(sql, "ai_chat_sessions", []);
  return c.json({ success: true, cleared: existing.length });
});
aiRoutes.delete("/api/super-admin/ai-automation/chat-history/:id", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const existing = await dbGetPlatformSetting(sql, "ai_chat_sessions") || [];
  const idx = existing.findIndex((t) => t.id === c.req.param("id"));
  if (idx === -1) return c.json({ error: "Chat entry not found." }, 404);
  existing.splice(idx, 1);
  await dbSavePlatformSetting(sql, "ai_chat_sessions", existing);
  return c.json({ success: true });
});
aiRoutes.get("/api/dashboard/preferences/email", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  return c.json({ promoOptOut: Boolean(user.promoOptOut), promoOptOutAt: user.promoOptOutAt || null });
});
aiRoutes.put("/api/dashboard/preferences/email", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const settings = await loadAiAutomationSettings(sql);
  if (!settings.userPermissions.allowUserPromoOptOut) {
    return c.json({ error: "Email preference self-service is temporarily restricted." }, 403);
  }
  const { promoOptOut } = await parseJsonBody(c);
  const optOut = Boolean(promoOptOut);
  user.promoOptOut = optOut;
  user.promoOptOutAt = optOut ? (/* @__PURE__ */ new Date()).toISOString() : void 0;
  user.promoOptOutToken = await ensureUserUnsubscribeToken(c.env, user);
  await dbUpsertUser(sql, user);
  return c.json({ success: true, promoOptOut: Boolean(user.promoOptOut), promoOptOutAt: user.promoOptOutAt || null });
});
aiRoutes.get("/api/unsubscribe", async (c) => {
  const token = String(c.req.query("token") || "").trim();
  const sql = c.get("sql");
  const user = token ? await verifyUnsubscribeToken(c.env, sql, token) : null;
  if (!user) {
    return c.html(
      '<!doctype html><html><body style="background:#07070a;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;"><h2>Invalid or expired unsubscribe link</h2><p>You can update email preferences inside your Rudraatma dashboard.</p></body></html>',
      400
    );
  }
  user.promoOptOut = true;
  user.promoOptOutAt = (/* @__PURE__ */ new Date()).toISOString();
  await dbUpsertUser(sql, user);
  return c.html(
    `<!doctype html><html><body style="background:#07070a;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;"><div style="max-width:500px;margin:auto;background:#0d0d12;border:1px solid #d4af37;border-radius:14px;padding:30px;"><h2 style="color:#facc15;margin-top:0;">Unsubscribed Successfully</h2><p>${user.email} has been opted out of Rudraatma Music Distribution promotional emails.</p></div></body></html>`,
    200
  );
});
aiRoutes.post("/api/unsubscribe", async (c) => {
  const body = await parseJsonBody(c);
  const token = String(body.token || c.req.query("token") || "").trim();
  const sql = c.get("sql");
  const user = token ? await verifyUnsubscribeToken(c.env, sql, token) : null;
  if (!user) return c.json({ error: "Invalid unsubscribe token." }, 400);
  user.promoOptOut = true;
  user.promoOptOutAt = (/* @__PURE__ */ new Date()).toISOString();
  await dbUpsertUser(sql, user);
  return c.json({ success: true, email: user.email, promoOptOut: true });
});

// src/routes/superAdmin.ts
var superAdminRoutes = new Hono3();
var LOGIN_LOCK_MAX = 5;
var LOGIN_LOCK_DURATION_MS = 15 * 60 * 1e3;
var ALLOWED_APPROVAL_ACTIONS = /* @__PURE__ */ new Set([
  "KYC_APPROVE",
  "KYC_REJECT",
  "KYC_REQUEST_REUPLOAD",
  "RELEASE_APPROVE",
  "RELEASE_REJECT",
  "RELEASE_REQUEST_CORRECTIONS",
  "RELEASE_PUBLISH",
  "RELEASE_METADATA_UPDATE",
  "USER_SUSPEND",
  "USER_TERMINATE",
  "USER_REACTIVATE",
  "SUBSCRIPTION_MANAGE",
  "PAYMENT_REFUND",
  "SETTINGS_UPDATE",
  "AI_SETTINGS_UPDATE",
  "PROFILE_APPROVE",
  "PROFILE_REJECT",
  "PROFILE_REQUEST_CHANGES",
  "PROMO_REVOKE",
  "PAYOUT_COMPLETE",
  "PAYOUT_REJECT"
]);
function normalizeProfileStatus(status) {
  const s = String(status || "").trim().toUpperCase().replace(/\s+/g, "_");
  if (s === "APPROVED") return "APPROVED";
  if (s === "SUBMITTED" || s === "PENDING_REVIEW") return "PENDING_REVIEW";
  if (s === "UNDER_REVIEW") return "UNDER_REVIEW";
  if (s === "CHANGES_REQUESTED" || s === "CHANGES_REQUIRED") return "CHANGES_REQUIRED";
  if (s === "REJECTED") return "REJECTED";
  return "DRAFT";
}
__name(normalizeProfileStatus, "normalizeProfileStatus");
function getMainSuperAdminEmail(env) {
  return (env.SUPER_ADMIN_EMAIL || "").trim().toLowerCase();
}
__name(getMainSuperAdminEmail, "getMainSuperAdminEmail");
async function verifySecretOrPin(plain, storedHash) {
  if (!storedHash) return { valid: false, upgradeNeeded: false };
  if (storedHash.startsWith("pbkdf2_sha256$")) {
    return { valid: await verifyPbkdf2Password(plain, storedHash), upgradeNeeded: false };
  }
  if (storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$") || storedHash.startsWith("$2y$")) {
    try {
      const matched = await bcryptjs_default.compare(plain, storedHash);
      return { valid: matched, upgradeNeeded: matched };
    } catch {
      return { valid: false, upgradeNeeded: false };
    }
  }
  return { valid: timingSafeEqualStr(plain, storedHash), upgradeNeeded: true };
}
__name(verifySecretOrPin, "verifySecretOrPin");
function getTimeBuckets(range) {
  const now = Date.now();
  const buckets = [];
  if (range === "24h") {
    for (let i = 5; i >= 0; i--) {
      const endMs = now - i * 4 * 36e5;
      const startMs = endMs - 4 * 36e5;
      const d2 = new Date(endMs);
      buckets.push({ label: `${String(d2.getUTCHours()).padStart(2, "0")}:00`, startMs, endMs });
    }
    return buckets;
  }
  if (range === "7d") {
    for (let i = 6; i >= 0; i--) {
      const endMs = now - i * 864e5;
      const startMs = endMs - 864e5;
      const d2 = new Date(endMs);
      buckets.push({ label: d2.toISOString().slice(5, 10), startMs, endMs });
    }
    return buckets;
  }
  if (range === "30d") {
    for (let i = 5; i >= 0; i--) {
      const endMs = now - i * 5 * 864e5;
      const startMs = endMs - 5 * 864e5;
      const d2 = new Date(endMs);
      buckets.push({ label: d2.toISOString().slice(5, 10), startMs, endMs });
    }
    return buckets;
  }
  const count = range === "1y" || range === "all" ? 12 : 6;
  const nowDate = /* @__PURE__ */ new Date();
  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - i, 1));
    const end = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - i + 1, 0, 23, 59, 59, 999));
    const label = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}`;
    buckets.push({ label, startMs: start.getTime(), endMs: end.getTime() });
  }
  return buckets;
}
__name(getTimeBuckets, "getTimeBuckets");
function toCsvCell(val) {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
__name(toCsvCell, "toCsvCell");
function rowsToCsv(headers, rows) {
  const head = headers.map(toCsvCell).join(",");
  const body = rows.map((r) => r.map(toCsvCell).join(",")).join("\n");
  return `${head}
${body}`;
}
__name(rowsToCsv, "rowsToCsv");
async function loadLiveSnapshot(sql, options = {}) {
  const includeTest = Boolean(options.includeTest);
  const started = Date.now();
  const [
    rawUsers,
    rawDashboardsList,
    rawOrders,
    rawAuditLogs,
    contacts,
    feedbacks,
    aiJobs,
    aiResults,
    appeals
  ] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql),
    dbListAuditLogs(sql, 500),
    dbGetPlatformSetting(sql, "contact_submissions"),
    dbGetPlatformSetting(sql, "artist_feedbacks"),
    options.includeAi ? dbListAiJobs(sql, 200) : Promise.resolve([]),
    options.includeAi ? dbListAiResults(sql, 200) : Promise.resolve([]),
    options.includeAi ? dbListAppeals(sql) : Promise.resolve([])
  ]);
  const dashboardsMap = /* @__PURE__ */ new Map();
  for (const row of rawDashboardsList) {
    dashboardsMap.set(row.userId, row.data);
  }
  const testUserIds = /* @__PURE__ */ new Set();
  const nonAdminUsers = [];
  for (const u of rawUsers) {
    if (isTestOrDemoUser(u)) testUserIds.add(u.id);
    if (u.role !== "SUPER_ADMIN") nonAdminUsers.push(u);
  }
  const excludedTestUsers = nonAdminUsers.filter((u) => isTestOrDemoUser(u));
  const users = includeTest ? nonAdminUsers : nonAdminUsers.filter((u) => !isTestOrDemoUser(u));
  const userLookup = new Map(rawUsers.map((u) => [u.id, u]));
  const allReleases = [];
  const takedownRequests = [];
  let excludedReleases = 0;
  for (const u of nonAdminUsers) {
    const isTestU = isTestOrDemoUser(u);
    const dash = dashboardsMap.get(u.id);
    for (const rel of dash?.releases || []) {
      const enriched = {
        ...rel,
        ownerId: u.id,
        ownerName: u.fullName,
        ownerEmail: u.email,
        isTestRecord: isTestU
      };
      if (!includeTest && isTestU) {
        excludedReleases++;
      } else {
        allReleases.push(enriched);
      }
      if (rel.status === "Takedown Requested") {
        if (includeTest || !isTestU) takedownRequests.push(enriched);
      }
    }
    for (const req of dash?.requests || []) {
      if (req.type === "Takedown") {
        if (includeTest || !isTestU) {
          takedownRequests.push({
            id: req.id,
            title: req.details,
            ownerEmail: u.email,
            ownerName: u.fullName,
            status: req.status,
            submittedAt: req.date
          });
        }
      }
    }
  }
  let excludedOrders = 0;
  const orders = [];
  for (const o of rawOrders) {
    const isTestO = isTestOrDemoOrder(o, testUserIds);
    if (!includeTest && isTestO) {
      excludedOrders++;
    } else {
      orders.push({ ...o, isTestRecord: isTestO });
    }
  }
  let excludedSubs = 0;
  const subscriptions = [];
  for (const u of nonAdminUsers) {
    const dash = dashboardsMap.get(u.id);
    if (dash?.subscription) {
      const isTestU = isTestOrDemoUser(u);
      if (!includeTest && isTestU) {
        excludedSubs++;
      } else {
        subscriptions.push({
          ...dash.subscription,
          userId: u.id,
          userName: u.fullName,
          userEmail: u.email,
          isTestRecord: isTestU
        });
      }
    }
  }
  return {
    ok: true,
    dataSource: "postgresql-live",
    connectionStatus: "connected",
    lastSyncedAt: (/* @__PURE__ */ new Date()).toISOString(),
    latencyMs: Date.now() - started,
    includeTest,
    excludedTestCounts: {
      users: excludedTestUsers.length,
      releases: excludedReleases,
      orders: excludedOrders,
      subscriptions: excludedSubs
    },
    users: users.map((u) => ({ ...u, isTestRecord: isTestOrDemoUser(u) || testUserIds.has(u.id) || userLookup.get(u.id)?.isTestUser })),
    dashboards: dashboardsMap,
    releases: allReleases,
    orders,
    paidOrders: orders.filter((o) => o.status === "paid"),
    pendingOrders: orders.filter((o) => o.status === "created"),
    failedOrders: orders.filter((o) => o.status === "failed" || o.status === "cancelled"),
    refundedOrders: orders.filter((o) => o.status === "refunded"),
    subscriptions,
    auditLogs: rawAuditLogs,
    aiJobs,
    aiResults,
    releaseAppeals: appeals,
    takedownRequests,
    contactSubmissions: Array.isArray(contacts) ? contacts : [],
    artistFeedbacks: Array.isArray(feedbacks) ? feedbacks : []
  };
}
__name(loadLiveSnapshot, "loadLiveSnapshot");
async function buildPlatformIntelligence(env, sql, snapshot) {
  const emailDiag = getSafeEmailDiagnostics(env);
  const settings = await dbGetPlatformSettings(sql);
  const aiSettings = await dbGetAiSettings(sql);
  const approvals = await dbListApprovalRequests(sql);
  const hasRazorpayKeys = Boolean(env.RAZORPAY_KEY_ID?.trim() && env.RAZORPAY_KEY_SECRET?.trim());
  const hasGeminiKey = Boolean(env.GEMINI_API_KEY?.trim());
  const hasAcoustIdKey = Boolean(env.ACOUSTID_API_KEY?.trim());
  const completed = [
    "Super Admin Command Center RBAC & Executive Session Guard",
    "Creator Onboarding Pipeline & 5-Step Distribution Submission",
    "Verified Financial Ledger & DSP Statement Governance"
  ];
  const working = [
    `Neon PostgreSQL Serverless Connected (${snapshot.latencyMs}ms latency)`,
    `Media Storage Provider Active: ${getStorageProviderName(env).toUpperCase()}`
  ];
  const notWorking = [];
  const pending = [];
  const needsConfiguration = [];
  const immediateAttention = [];
  const nextSteps = [];
  let orderCounter = 1;
  if (emailDiag.configured && emailDiag.validHttpsUrl) {
    working.push("Google Apps Script Email OTP Relay configured");
  } else {
    notWorking.push("Transactional Email OTP Relay (GOOGLE_SCRIPT_URL / GOOGLE_SCRIPT_SECRET incomplete)");
    immediateAttention.push("Artist signup, login 2FA, and password reset OTP emails cannot send until Apps Script secrets are set.");
    nextSteps.push({
      id: "email_relay_config",
      order: orderCounter++,
      category: "Email & Auth",
      title: "Configure Valid Google Apps Script Email Relay",
      actualStatus: "NOT_CONFIGURED",
      technicalExplanation: "Production OTP delivery requires GOOGLE_SCRIPT_URL (https://...) and GOOGLE_SCRIPT_SECRET.",
      severity: "critical",
      recommendedSolution: "Set GOOGLE_SCRIPT_URL and GOOGLE_SCRIPT_SECRET via Wrangler secrets and test in Settings.",
      requiredPermissions: "Environment Owner / Super Admin",
      ownerApprovalRequired: false
    });
  }
  if (hasRazorpayKeys && settings.paymentSettings.razorpayEnabled) {
    working.push("Razorpay Server-Side Payment Gateway Keys Configured");
  } else {
    needsConfiguration.push("Razorpay Gateway Keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) not configured or disabled");
    nextSteps.push({
      id: "razorpay_config",
      order: orderCounter++,
      category: "Payments",
      title: "Configure Live Razorpay API Credentials",
      actualStatus: hasRazorpayKeys ? "DISABLED_IN_SETTINGS" : "KEYS_NOT_CONFIGURED",
      technicalExplanation: "Paid checkouts and webhook HMAC validation require RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
      severity: "high",
      recommendedSolution: "Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET secrets and enable Razorpay in Payment Settings.",
      requiredPermissions: "Super Admin + Environment Owner",
      ownerApprovalRequired: true,
      suggestedActionType: "SETTINGS_UPDATE"
    });
  }
  if (hasGeminiKey) {
    working.push(`Gemini API Configured (${aiSettings.geminiModel || "gemini-2.5-flash"})`);
  } else {
    needsConfiguration.push("GEMINI_API_KEY missing \u2014 AI compliance and executive assistant run in deterministic mode");
    nextSteps.push({
      id: "gemini_config",
      order: orderCounter++,
      category: "AI Services",
      title: "Add GEMINI_API_KEY for Live AI Intelligence",
      actualStatus: "NOT_CONFIGURED",
      technicalExplanation: "Server-side Gemini API calls require GEMINI_API_KEY in Cloudflare Worker secrets.",
      severity: "medium",
      recommendedSolution: "Configure GEMINI_API_KEY via `wrangler secret put GEMINI_API_KEY`.",
      requiredPermissions: "Environment Owner",
      ownerApprovalRequired: false
    });
  }
  if (hasAcoustIdKey) {
    working.push("AcoustID Audio Fingerprint Lookup Key Configured");
  } else {
    needsConfiguration.push("ACOUSTID_API_KEY missing + native ffmpeg/fpcalc binaries unavailable in Cloudflare Workers isolate");
  }
  const pendingKycs = snapshot.users.filter((u) => u.kyc?.status === "Pending");
  if (pendingKycs.length > 0) {
    pending.push(`${pendingKycs.length} artist KYC submission(s) awaiting manual review`);
    nextSteps.push({
      id: "pending_kyc",
      order: orderCounter++,
      category: "KYC Verification",
      title: `Review ${pendingKycs.length} Pending KYC Submission(s)`,
      actualStatus: `${pendingKycs.length} PENDING`,
      technicalExplanation: "Artists require explicit KYC approval before unlocking payouts and protected distribution flows.",
      severity: "high",
      recommendedSolution: "Inspect KYC documents under User Management and approve/reject via Owner Approval.",
      requiredPermissions: "SUPER_ADMIN",
      ownerApprovalRequired: true,
      suggestedActionType: "KYC_APPROVE",
      targetId: pendingKycs[0].id
    });
  }
  const pendingReleases = snapshot.releases.filter((r) => r.status === "Submitted" || r.status === "Under Review");
  if (pendingReleases.length > 0) {
    pending.push(`${pendingReleases.length} release submission(s) waiting in Review Queue`);
    nextSteps.push({
      id: "pending_releases",
      order: orderCounter++,
      category: "Release Operations",
      title: `Review ${pendingReleases.length} Pending Music Release(s)`,
      actualStatus: `${pendingReleases.length} PENDING_REVIEW`,
      technicalExplanation: "Submitted releases await metadata and compliance approval.",
      severity: "high",
      recommendedSolution: "Review metadata and AI compliance scores before approving.",
      requiredPermissions: "SUPER_ADMIN",
      ownerApprovalRequired: true,
      suggestedActionType: "RELEASE_APPROVE",
      targetId: pendingReleases[0].id
    });
  }
  const highRiskAi = snapshot.aiResults.filter((r) => r.riskScore >= 65 || r.decision === "rejected");
  if (highRiskAi.length > 0) {
    immediateAttention.push(`${highRiskAi.length} HIGH-RISK copyright/metadata AI alert(s) flagged.`);
  }
  const pendingApprovals = approvals.filter((a2) => a2.status === "PENDING" || a2.status === "PENDING_OWNER_APPROVAL");
  if (pendingApprovals.length > 0) {
    immediateAttention.push(`${pendingApprovals.length} proposed action(s) awaiting explicit Owner Approval.`);
  }
  if (settings.maintenanceMode) {
    immediateAttention.push("Maintenance Mode is currently ENABLED globally.");
  }
  if (nextSteps.length === 0) {
    nextSteps.push({
      id: "all_clear",
      order: 1,
      category: "Operations",
      title: "All Platform Subsystems & Operational Queues Clear",
      actualStatus: "HEALTHY",
      technicalExplanation: "No pending KYC verifications, release backlogs, or critical failures detected in Neon PostgreSQL.",
      severity: "info",
      recommendedSolution: "Monitor Executive Reports and Audit Logs as creator activity grows.",
      requiredPermissions: "SUPER_ADMIN",
      ownerApprovalRequired: false
    });
  }
  return {
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    dataSource: snapshot.dataSource,
    connectionStatus: snapshot.connectionStatus,
    counts: {
      completed: completed.length,
      working: working.length,
      notWorking: notWorking.length,
      pending: pending.length,
      needsConfiguration: needsConfiguration.length,
      immediateAttention: immediateAttention.length
    },
    completed,
    working,
    notWorking,
    pending,
    needsConfiguration,
    immediateAttention,
    nextSteps
  };
}
__name(buildPlatformIntelligence, "buildPlatformIntelligence");
superAdminRoutes.post("/api/super-admin/bootstrap", authIpRateLimiter, async (c) => {
  const configuredSecret = (c.env.SUPER_ADMIN_BOOTSTRAP_SECRET || "").trim();
  if (!configuredSecret) {
    return c.json({ error: "Super Admin bootstrap is not configured on this server." }, 503);
  }
  const { bootstrapSecret, email, password, fullName } = await parseJsonBody(c);
  if (!bootstrapSecret || !timingSafeEqualStr(String(bootstrapSecret).trim(), configuredSecret)) {
    return c.json({ error: "Invalid bootstrap authorization secret." }, 403);
  }
  const cleanEmail = (email || getMainSuperAdminEmail(c.env)).trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return c.json({ error: "Valid Super Admin email is required." }, 400);
  }
  if (!password || password.length < 10) {
    return c.json({ error: "Super Admin password must be at least 10 characters." }, 400);
  }
  const sql = c.get("sql");
  const existing = await dbGetUserByEmail(sql, cleanEmail);
  const user = existing ? {
    ...existing,
    fullName: fullName?.trim() || existing.fullName || "Rudraatma Super Admin",
    passwordHash: await hashPassword(password),
    role: "SUPER_ADMIN",
    isActive: true,
    accountStatus: "active"
  } : {
    id: "usr_sa_" + randomHex(4),
    fullName: fullName?.trim() || "Rudraatma Super Admin",
    email: cleanEmail,
    country: "India",
    passwordHash: await hashPassword(password),
    role: "SUPER_ADMIN",
    isActive: true,
    accountStatus: "active",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  await dbUpsertUser(sql, user);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: cleanEmail,
    actorRole: "SUPER_ADMIN",
    action: "SUPER_ADMIN_BOOTSTRAPPED",
    entityType: "user",
    entityId: user.id,
    details: `Bootstrapped Super Admin credentials for ${cleanEmail}.`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({ success: true, user: sanitizeUserForClient(user) });
});
superAdminRoutes.post("/api/super-admin/login", authIpRateLimiter, async (c) => {
  const { email, password, twoFactorPin } = await parseJsonBody(c);
  if (!email || !password) {
    return c.json({ error: "Email and password are required." }, 400);
  }
  const sql = c.get("sql");
  await bootstrapSuperAdminIfNeeded(sql, c.env);
  const cleanEmail = email.trim().toLowerCase();
  const attempt = await dbGetLoginAttempt(sql, cleanEmail);
  if (attempt && attempt.lockedUntil > Date.now()) {
    const mins = Math.ceil((attempt.lockedUntil - Date.now()) / 6e4);
    return c.json({ error: `Account locked due to repeated failed attempts. Retry in ${mins} minute(s).` }, 423);
  }
  const [user, settings] = await Promise.all([dbGetUserByEmail(sql, cleanEmail), dbGetPlatformSettings(sql)]);
  if (!user || user.role !== "SUPER_ADMIN") {
    const count = (attempt?.count || 0) + 1;
    await dbSaveLoginAttempt(sql, cleanEmail, {
      count,
      lockedUntil: count >= LOGIN_LOCK_MAX ? Date.now() + LOGIN_LOCK_DURATION_MS : 0,
      lastAttempt: Date.now()
    });
    await dbSaveAuditLog(sql, {
      id: "aud_" + Date.now(),
      actorEmail: cleanEmail,
      actorRole: "ANONYMOUS",
      action: "SUPER_ADMIN_LOGIN_FAILED",
      entityType: "security",
      entityId: cleanEmail,
      details: `Unauthorized Super Admin login attempt for ${cleanEmail} from IP ${getClientIp(c.req.raw)}.`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    return c.json({ error: "Invalid Super Admin credentials." }, 401);
  }
  const pwRes = await verifyAndUpgradePassword(user, password, c.env, (u) => dbUpsertUser(sql, u), c.get("fetcher"));
  if (!pwRes.valid) {
    const count = (attempt?.count || 0) + 1;
    await dbSaveLoginAttempt(sql, cleanEmail, {
      count,
      lockedUntil: count >= LOGIN_LOCK_MAX ? Date.now() + LOGIN_LOCK_DURATION_MS : 0,
      lastAttempt: Date.now()
    });
    await dbSaveAuditLog(sql, {
      id: "aud_" + Date.now(),
      actorEmail: cleanEmail,
      actorRole: "SUPER_ADMIN",
      action: "SUPER_ADMIN_LOGIN_FAILED",
      entityType: "security",
      entityId: user.id,
      details: `Invalid Super Admin password attempt for ${cleanEmail} from IP ${getClientIp(c.req.raw)}.`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    return c.json({ error: pwRes.cpuLimitNote || "Invalid Super Admin credentials." }, 401);
  }
  if (settings.adminTwoFactorEnabled && settings.adminTotpPinHash) {
    if (!twoFactorPin) {
      return c.json({ error: "Two-Factor Security PIN required.", requires2FA: true }, 403);
    }
    const pinRes = await verifySecretOrPin(String(twoFactorPin).trim(), settings.adminTotpPinHash);
    if (!pinRes.valid) {
      await dbSaveAuditLog(sql, {
        id: "aud_" + Date.now(),
        actorEmail: cleanEmail,
        actorRole: "SUPER_ADMIN",
        action: "SUPER_ADMIN_2FA_FAILED",
        entityType: "security",
        entityId: user.id,
        details: `Invalid 2FA PIN entered during Super Admin login from IP ${getClientIp(c.req.raw)}.`,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
      return c.json({ error: "Invalid 2FA Security PIN." }, 401);
    }
    if (pinRes.upgradeNeeded) {
      settings.adminTotpPinHash = await hashPassword(String(twoFactorPin).trim());
      await dbSavePlatformSetting(sql, "platform_settings", settings);
    }
  }
  await dbDeleteLoginAttempt(sql, cleanEmail);
  const now = Date.now();
  const token = "sa_" + randomHex(32);
  const session = {
    token,
    userId: user.id,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
  await dbSaveSession(sql, session);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: cleanEmail,
    actorRole: "SUPER_ADMIN",
    action: "SUPER_ADMIN_LOGIN",
    entityType: "session",
    entityId: user.id,
    details: `Super Admin authenticated from IP ${getClientIp(c.req.raw)}.`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({
    success: true,
    token,
    user: sanitizeUserForClient(user),
    session: {
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
      idleTimeoutMinutes: Math.round(SESSION_IDLE_TIMEOUT_MS / 6e4)
    }
  });
});
superAdminRoutes.post("/api/super-admin/test-smtp", requireSuperAdmin, async (c) => {
  const diag = getSafeEmailDiagnostics(c.env);
  const cfg = resolveAppsScriptEmailConfig(c.env);
  if (!cfg.configured) {
    return c.json(
      {
        connected: false,
        ...diag,
        error: `Email relay not configured (missing: ${cfg.missingVars.join(", ")}).`
      },
      503
    );
  }
  try {
    const fetcher = c.get("fetcher");
    const res = await fetcher(cfg.url, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ secret: cfg.secret, type: "healthcheck", action: "ping" })
    });
    const text = await res.text().catch(() => "");
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    const connected = res.ok && (parsed === null || parsed.success !== false);
    return c.json(
      {
        connected,
        status: res.status,
        ...diag,
        error: connected ? void 0 : `Apps Script healthcheck returned HTTP ${res.status}`
      },
      connected ? 200 : 502
    );
  } catch (err) {
    return c.json(
      {
        connected: false,
        ...diag,
        error: err?.message || "Apps Script relay unreachable"
      },
      502
    );
  }
});
superAdminRoutes.post("/api/super-admin/otp-email-preview", requireSuperAdmin, async (c) => {
  const { otp = "482910", purpose = "signup", recipientEmail } = await parseJsonBody(c);
  const websiteUrl = (c.env.FRONTEND_URL || c.env.APP_URL || "https://rudraatmamusicdistribution.online").trim().replace(/\/+$/, "");
  const rendered = buildOtpEmailTemplate({
    otp: String(otp),
    purpose: purpose === "login" || purpose === "reset" ? purpose : "signup",
    websiteUrl
  });
  return c.json({
    success: true,
    recipientEmail: recipientEmail || "artist@example.com",
    ...rendered,
    diagnostics: getSafeEmailDiagnostics(c.env)
  });
});
superAdminRoutes.get("/api/super-admin/overview", requireSuperAdmin, async (c) => {
  const includeTest = c.req.query("includeTest") === "true";
  const range = c.req.query("range") || "6m";
  const sql = c.get("sql");
  const snapshot = await loadLiveSnapshot(sql, { includeTest, includeAi: true });
  const allUsers = snapshot.users;
  const allReleases = snapshot.releases;
  const orders = snapshot.orders;
  const successfulOrders = snapshot.paidOrders;
  const totalRevenue = successfulOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
  const activeSubs = snapshot.subscriptions.filter((s) => s.status === "active").length;
  let openTicketsCount = snapshot.contactSubmissions.filter((x2) => (x2.status || "Open") !== "Resolved").length;
  for (const u of allUsers) {
    const dash = snapshot.dashboards.get(u.id);
    openTicketsCount += (dash?.tickets || []).filter((t) => t.status !== "Resolved").length;
  }
  const kpis = {
    totalUsers: allUsers.length,
    activeUsers: allUsers.filter((u) => (u.accountStatus || "active") === "active" && u.isActive).length,
    suspendedUsers: allUsers.filter((u) => u.accountStatus === "suspended").length,
    terminatedUsers: allUsers.filter((u) => u.accountStatus === "terminated").length,
    pendingKyc: allUsers.filter((u) => u.kyc?.status === "Pending").length,
    approvedKyc: allUsers.filter((u) => u.kyc?.status === "Approved").length,
    totalReleases: allReleases.length,
    draftReleases: allReleases.filter((r) => r.status === "Draft").length,
    pendingReleaseReviews: allReleases.filter((r) => r.status === "Submitted" || r.status === "Under Review").length,
    approvedReleases: allReleases.filter((r) => r.status === "Approved").length,
    publishedReleases: allReleases.filter((r) => ["Live", "Published", "Delivered", "Distributed"].includes(r.status)).length,
    rejectedReleases: allReleases.filter((r) => r.status === "Rejected" || r.status === "Action Required" || r.status === "Changes Requested").length,
    takedownRequestsCount: snapshot.takedownRequests.length,
    totalOrders: orders.length,
    paidOrdersCount: successfulOrders.length,
    pendingOrdersCount: snapshot.pendingOrders.length,
    failedOrdersCount: snapshot.failedOrders.length,
    refundedOrdersCount: snapshot.refundedOrders.length,
    totalRevenue,
    activeSubscriptions: activeSubs,
    openTickets: openTicketsCount,
    totalFeedbacks: snapshot.artistFeedbacks.length
  };
  const buckets = getTimeBuckets(range);
  const userGrowth = buckets.map((b2) => {
    const newUsers = allUsers.filter((u) => {
      const ts = new Date(u.createdAt || 0).getTime();
      return ts >= b2.startMs && ts <= b2.endMs;
    }).length;
    const totalUsersToDate = allUsers.filter((u) => new Date(u.createdAt || 0).getTime() <= b2.endMs).length;
    return { month: b2.label, newUsers, totalUsers: totalUsersToDate };
  });
  const revenueTrend = buckets.map((b2) => {
    const bucketOrders = successfulOrders.filter((o) => {
      const ts = new Date(o.paidAt || o.createdAt || 0).getTime();
      return ts >= b2.startMs && ts <= b2.endMs;
    });
    const revenue = bucketOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
    const releases = allReleases.filter((r) => {
      const ts = new Date(r.submittedAt || r.releaseDate || 0).getTime();
      return ts >= b2.startMs && ts <= b2.endMs;
    }).length;
    return { month: b2.label, revenue, orders: bucketOrders.length, releases };
  });
  const releaseStatusBreakdown = [
    { name: "Published / Live", value: kpis.publishedReleases, color: "#10b981" },
    { name: "Approved", value: kpis.approvedReleases, color: "#d4af37" },
    { name: "Pending Review", value: kpis.pendingReleaseReviews, color: "#f59e0b" },
    { name: "Rejected / Action Req", value: kpis.rejectedReleases, color: "#ef4444" },
    { name: "Draft", value: kpis.draftReleases, color: "#64748b" }
  ];
  const platformActivity = buckets.map((b2) => {
    const adminActions = snapshot.auditLogs.filter((l) => {
      const ts = new Date(l.timestamp || 0).getTime();
      return ts >= b2.startMs && ts <= b2.endMs;
    }).length;
    const releases = allReleases.filter((r) => {
      const ts = new Date(r.submittedAt || r.releaseDate || 0).getTime();
      return ts >= b2.startMs && ts <= b2.endMs;
    }).length;
    const payments = successfulOrders.filter((o) => {
      const ts = new Date(o.paidAt || o.createdAt || 0).getTime();
      return ts >= b2.startMs && ts <= b2.endMs;
    }).length;
    return { day: b2.label, adminActions, releases, payments };
  });
  const topContent = allReleases.map((r) => ({
    id: r.id,
    title: r.title,
    artist: r.artist,
    type: r.type || "Single",
    status: r.status,
    tracksCount: Array.isArray(r.tracks) ? r.tracks.length : 1,
    streams: Number(r.streams || r.totalStreams || 0),
    submittedAt: r.submittedAt || r.releaseDate || ""
  })).sort((a2, b2) => b2.streams - a2.streams || new Date(b2.submittedAt || 0).getTime() - new Date(a2.submittedAt || 0).getTime()).slice(0, 6);
  const recentActivity = [
    ...allUsers.map((u) => ({
      id: `act_u_${u.id}`,
      kind: "user",
      title: `Artist registered: ${u.fullName}`,
      subtitle: `${u.email} \xB7 ${u.country || "India"}`,
      timestamp: u.createdAt
    })),
    ...allReleases.map((r) => ({
      id: `act_r_${r.id}`,
      kind: "release",
      title: `Release ${r.status}: ${r.title}`,
      subtitle: `${r.artist} \xB7 ${r.ownerEmail || ""}`,
      timestamp: r.lastReviewedAt || r.submittedAt || r.releaseDate || (/* @__PURE__ */ new Date()).toISOString()
    })),
    ...orders.map((o) => ({
      id: `act_o_${o.orderId}`,
      kind: "payment",
      title: `Order ${o.status}: \u20B9${Number(o.amount || 0).toLocaleString("en-IN")}`,
      subtitle: `${o.planName || o.planId} \xB7 ${o.userEmail || ""}`,
      timestamp: o.paidAt || o.createdAt
    })),
    ...snapshot.auditLogs.slice(0, 20).map((l) => ({
      id: `act_a_${l.id}`,
      kind: "audit",
      title: l.action,
      subtitle: `${l.actorEmail} \xB7 ${l.details}`,
      timestamp: l.timestamp
    }))
  ].filter((item) => item.timestamp).sort((a2, b2) => new Date(b2.timestamp).getTime() - new Date(a2.timestamp).getTime()).slice(0, 10);
  return c.json({
    dataUnavailable: false,
    range,
    kpis,
    charts: { userGrowth, revenueTrend, releaseStatusBreakdown, platformActivity },
    topContent,
    recentActivity,
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      latencyMs: snapshot.latencyMs,
      includeTest: snapshot.includeTest,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});
superAdminRoutes.get("/api/super-admin/session", requireSuperAdmin, async (c) => {
  const resolved = await resolveAuthenticatedSession(c);
  if (!resolved) return c.json({ error: "Authentication required." }, 401);
  const { user, session } = resolved;
  const settings = await dbGetPlatformSettings(c.get("sql"));
  return c.json({
    session: {
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      tokenPrefix: session.token.slice(0, 12) + "...",
      loginAt: session.createdAt ? new Date(session.createdAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
      lastActivityAt: session.lastSeenAt ? new Date(session.lastSeenAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
      expiresAt: new Date(session.expiresAt).toISOString(),
      idleTimeoutMinutes: Math.round(SESSION_IDLE_TIMEOUT_MS / 6e4),
      twoFactorEnabled: Boolean(settings.adminTwoFactorEnabled && settings.adminTotpPinHash),
      ip: getClientIp(c.req.raw)
    }
  });
});
superAdminRoutes.get("/api/super-admin/intelligence", requireSuperAdmin, async (c) => {
  const includeTest = c.req.query("includeTest") === "true";
  const sql = c.get("sql");
  const snapshot = await loadLiveSnapshot(sql, { includeTest, includeAi: true });
  const intelligence = await buildPlatformIntelligence(c.env, sql, snapshot);
  return c.json({
    dataUnavailable: false,
    intelligence,
    integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      latencyMs: snapshot.latencyMs,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});
superAdminRoutes.get("/api/super-admin/users", requireSuperAdmin, async (c) => {
  const q = String(c.req.query("q") || "").trim().toLowerCase();
  const statusFilter = String(c.req.query("status") || "all").toLowerCase();
  const kycFilter = String(c.req.query("kyc") || "all").toLowerCase();
  const dateFrom = String(c.req.query("dateFrom") || "").trim();
  const dateTo = String(c.req.query("dateTo") || "").trim();
  const includeTest = c.req.query("includeTest") === "true";
  const snapshot = await loadLiveSnapshot(c.get("sql"), { includeTest });
  const list = snapshot.users.map((u) => {
    const dash = snapshot.dashboards.get(u.id);
    const orders = snapshot.orders.filter((o) => o.userId === u.id);
    const completion = computeArtistProfileCompletion(u.artistProfile);
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      country: u.country,
      role: u.role,
      isActive: u.isActive,
      isTestRecord: Boolean(u.isTestRecord || isTestOrDemoUser(u)),
      accountStatus: u.accountStatus || "active",
      statusReason: u.statusReason || "",
      createdAt: u.createdAt,
      selectedPlanId: u.selectedPlanId,
      profileCompletion: completion.percent,
      kycStatus: u.kyc?.status || "Not Submitted",
      servicesUnlocked: Boolean(u.kyc?.servicesUnlocked),
      releasesCount: dash?.releases?.length || 0,
      subscriptionStatus: dash?.subscription?.status || "none",
      planName: dash?.subscription?.planName || "None",
      totalSpent: orders.filter((o) => o.status === "paid").reduce((s, o) => s + Number(o.amount || 0), 0),
      paymentsCount: orders.length
    };
  }).filter((u) => {
    if (q && !u.fullName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q) && !u.id.toLowerCase().includes(q)) {
      return false;
    }
    if (statusFilter !== "all" && u.accountStatus !== statusFilter) return false;
    if (kycFilter !== "all" && u.kycStatus.toLowerCase() !== kycFilter) return false;
    if (dateFrom && u.createdAt.slice(0, 10) < dateFrom) return false;
    if (dateTo && u.createdAt.slice(0, 10) > dateTo) return false;
    return true;
  }).sort((a2, b2) => new Date(b2.createdAt).getTime() - new Date(a2.createdAt).getTime());
  return c.json({
    users: list,
    total: list.length,
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});
superAdminRoutes.get("/api/super-admin/users/:userId", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const target = await dbGetUserById(sql, c.req.param("userId"));
  if (!target) return c.json({ error: "User not found." }, 404);
  const [dash, orders, allLogs] = await Promise.all([
    dbGetDashboard(sql, target),
    dbListOrders(sql, target.id),
    dbListAuditLogs(sql, 200)
  ]);
  const activity = allLogs.filter((l) => l.actorEmail === target.email || l.entityId === target.id).slice(0, 40);
  const completion = computeArtistProfileCompletion(target.artistProfile);
  return c.json({
    user: {
      id: target.id,
      fullName: target.fullName,
      email: target.email,
      country: target.country,
      role: target.role,
      isActive: target.isActive,
      accountStatus: target.accountStatus || "active",
      statusReason: target.statusReason || "",
      createdAt: target.createdAt,
      selectedPlanId: target.selectedPlanId,
      profileCompletion: completion.percent,
      kyc: target.kyc || null
    },
    subscription: dash.subscription || null,
    releases: dash.releases || [],
    payments: orders,
    transactions: dash.transactions || [],
    tickets: dash.tickets || [],
    activity
  });
});
superAdminRoutes.post("/api/super-admin/users/:userId/status", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const target = await dbGetUserById(sql, c.req.param("userId"));
  if (!target) return c.json({ error: "User not found." }, 404);
  if (target.email === getMainSuperAdminEmail(c.env) || target.role === "SUPER_ADMIN") {
    return c.json({ error: "Main Super Admin account is protected and cannot be suspended or terminated." }, 403);
  }
  const { action, reason, forceReactivate } = await parseJsonBody(c);
  if (!action || !["suspend", "reactivate", "terminate"].includes(action)) {
    return c.json({ error: "Invalid status action. Must be suspend, reactivate, or terminate." }, 400);
  }
  if ((action === "suspend" || action === "terminate") && (!reason || !String(reason).trim())) {
    return c.json({ error: "A mandatory reason is required to suspend or terminate an account." }, 400);
  }
  const previousStatus = target.accountStatus || "active";
  if (action === "suspend") {
    target.accountStatus = "suspended";
    target.statusReason = String(reason).trim();
    await dbDeleteUserSessions(sql, target.id);
  } else if (action === "terminate") {
    target.accountStatus = "terminated";
    target.statusReason = String(reason).trim();
    await dbDeleteUserSessions(sql, target.id);
  } else {
    if (previousStatus === "terminated" && !forceReactivate) {
      return c.json({ error: "Terminated accounts require explicit confirmation to restore." }, 400);
    }
    target.accountStatus = "active";
    target.statusReason = String(reason || "Reactivated by Super Admin").trim();
  }
  await dbUpsertUser(sql, target);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: `USER_${action.toUpperCase()}`,
    entityType: "user",
    entityId: target.id,
    details: `Changed account ${target.email} from ${previousStatus} to ${target.accountStatus}. Reason: ${target.statusReason}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({
    success: true,
    accountStatus: target.accountStatus,
    statusReason: target.statusReason
  });
});
superAdminRoutes.get("/api/super-admin/kyc", requireSuperAdmin, async (c) => {
  const statusFilter = String(c.req.query("status") || "all").toLowerCase();
  const includeTest = c.req.query("includeTest") === "true";
  const includeUnsubmitted = c.req.query("includeUnsubmitted") === "true";
  const snapshot = await loadLiveSnapshot(c.get("sql"), { includeTest });
  const records = snapshot.users.map((u) => ({
    userId: u.id,
    fullName: u.fullName,
    email: u.email,
    country: u.country,
    accountStatus: u.accountStatus || "active",
    isTestRecord: Boolean(u.isTestRecord),
    profileCompletion: computeArtistProfileCompletion(u.artistProfile).percent,
    kyc: u.kyc || { status: "Not Submitted", servicesUnlocked: false }
  })).filter((r) => {
    if (statusFilter === "all") return r.kyc.status !== "Not Submitted" || includeUnsubmitted;
    return String(r.kyc.status || "").toLowerCase() === statusFilter;
  }).sort((a2, b2) => {
    const order2 = { Pending: 0, "Reupload Required": 1, Rejected: 2, Approved: 3, "Not Submitted": 4 };
    return (order2[a2.kyc.status] ?? 5) - (order2[b2.kyc.status] ?? 5);
  });
  return c.json({
    records,
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});
superAdminRoutes.post("/api/super-admin/kyc/:userId/review", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const target = await dbGetUserById(sql, c.req.param("userId"));
  if (!target) return c.json({ error: "User not found." }, 404);
  if (!target.kyc) return c.json({ error: "User has not submitted KYC documents." }, 400);
  const { decision, reason } = await parseJsonBody(c);
  if (!decision || !["approve", "reject", "request_reupload"].includes(decision)) {
    return c.json({ error: "Decision must be approve, reject, or request_reupload." }, 400);
  }
  if ((decision === "reject" || decision === "request_reupload") && (!reason || !String(reason).trim())) {
    return c.json({ error: "A clear reason is required when rejecting or requesting re-upload." }, 400);
  }
  target.kyc.reviewedAt = (/* @__PURE__ */ new Date()).toISOString();
  target.kyc.reviewedBy = admin.email;
  if (decision === "approve") {
    target.kyc.status = "Approved";
    target.kyc.servicesUnlocked = true;
    target.kyc.rejectionReason = void 0;
  } else if (decision === "reject") {
    target.kyc.status = "Rejected";
    target.kyc.servicesUnlocked = false;
    target.kyc.rejectionReason = String(reason).trim();
  } else {
    target.kyc.status = "Reupload Required";
    target.kyc.servicesUnlocked = false;
    target.kyc.rejectionReason = String(reason).trim();
  }
  await dbUpsertUser(sql, target);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: `KYC_${decision.toUpperCase()}`,
    entityType: "kyc",
    entityId: target.id,
    details: `KYC ${target.kyc.status} for ${target.email}${reason ? ` \u2014 Reason: ${reason}` : ""}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({ success: true, kyc: target.kyc });
});
superAdminRoutes.get("/api/super-admin/kyc/document/:fileId", async (c) => {
  const viewer = await getAuthenticatedUser(c);
  if (!viewer) return c.json({ error: "Unauthorized." }, 401);
  const sql = c.get("sql");
  const fileId = c.req.param("fileId");
  const users = await dbListUsers(sql);
  let ownerUserId = null;
  for (const u of users) {
    const k = u.kyc;
    if (k && (k.aadhaarFrontFileId === fileId || k.aadhaarBackFileId === fileId || k.panCardFileId === fileId || k.profilePhotoFileId === fileId || JSON.stringify(k).includes(fileId))) {
      ownerUserId = u.id;
      break;
    }
  }
  const stored = await getStoredMedia(c.env, sql, fileId, c.get("fetcher"));
  if (!ownerUserId && stored) {
    ownerUserId = stored.userId;
  }
  if (viewer.role !== "SUPER_ADMIN" && viewer.id !== ownerUserId) {
    return c.json({ error: "Access forbidden to private KYC document." }, 403);
  }
  if (!stored) return c.json({ error: "KYC document not found." }, 404);
  if (viewer.role === "SUPER_ADMIN") {
    await dbSaveAuditLog(sql, {
      id: "aud_" + Date.now(),
      actorEmail: viewer.email,
      actorRole: "SUPER_ADMIN",
      action: "KYC_DOCUMENT_VIEWED",
      entityType: "kyc_file",
      entityId: fileId,
      details: `Viewed private KYC document ${fileId} (owner: ${ownerUserId || "unknown"}).`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  return new Response(stored.bytes, {
    status: 200,
    headers: {
      "Content-Type": stored.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(stored.originalName)}"`,
      "Cache-Control": "no-store"
    }
  });
});
superAdminRoutes.get("/api/super-admin/releases", requireSuperAdmin, async (c) => {
  const statusFilter = String(c.req.query("status") || "all").toLowerCase();
  const q = String(c.req.query("q") || "").trim().toLowerCase();
  const includeTest = c.req.query("includeTest") === "true";
  const snapshot = await loadLiveSnapshot(c.get("sql"), { includeTest });
  const filtered = snapshot.releases.filter((r) => {
    if (statusFilter === "pending") {
      if (r.status !== "Submitted" && r.status !== "Under Review") return false;
    } else if (statusFilter === "published" || statusFilter === "distributed") {
      if (!["Distributed", "Live", "Published", "Delivered"].includes(r.status)) return false;
    } else if (statusFilter === "changes requested" || statusFilter === "action required") {
      if (r.status !== "Changes Requested" && r.status !== "Action Required") return false;
    } else if (statusFilter !== "all" && String(r.status || "").toLowerCase() !== statusFilter) {
      return false;
    }
    if (q && !String(r.title || "").toLowerCase().includes(q) && !String(r.artist || "").toLowerCase().includes(q) && !String(r.upc || "").toLowerCase().includes(q) && !String(r.ownerEmail || "").toLowerCase().includes(q)) {
      return false;
    }
    return true;
  }).sort((a2, b2) => new Date(b2.submittedAt || 0).getTime() - new Date(a2.submittedAt || 0).getTime());
  return c.json({
    releases: filtered,
    takedownRequests: snapshot.takedownRequests,
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});
superAdminRoutes.post("/api/super-admin/releases/:id/review", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const releaseId = c.req.param("id");
  const { action, reason, notes } = await parseJsonBody(c);
  if (!action || !["approve", "reject", "request_corrections", "publish", "mark_distributed"].includes(action)) {
    return c.json({ error: "Action must be approve, publish, mark_distributed, reject, or request_corrections." }, 400);
  }
  if ((action === "reject" || action === "request_corrections") && (!reason || !String(reason).trim())) {
    return c.json({ error: "A clear reason is required when rejecting or requesting corrections." }, 400);
  }
  const sql = c.get("sql");
  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const idx = (row.data?.releases || []).findIndex((r) => r.id === releaseId);
    if (idx >= 0) {
      if (row.userId === admin.id) {
        return c.json({ error: "Administrators cannot approve, reject, or review their own releases." }, 403);
      }
      const rel = row.data.releases[idx];
      const prevStatus = rel.status;
      rel.lastReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
      rel.reviewedByEmail = admin.email;
      rel.adminReviewNotes = notes?.trim() || reason?.trim() || "";
      let notifType = "approved";
      let notifTitle = "Release Approved!";
      let notifMessage = `Your release "${rel.title}" has been approved by Rudraatma Admin.`;
      if (action === "approve") {
        rel.status = "Approved";
        rel.adminRejectReason = void 0;
        rel.adminChangesRequired = void 0;
      } else if (action === "publish" || action === "mark_distributed") {
        rel.status = "Distributed";
        rel.distributedAt = (/* @__PURE__ */ new Date()).toISOString();
        rel.publishedAt = rel.distributedAt;
        rel.adminRejectReason = void 0;
        rel.adminChangesRequired = void 0;
        notifTitle = "Release Distributed!";
        notifMessage = `Your release "${rel.title}" is now marked Distributed across streaming platforms.`;
      } else if (action === "reject") {
        rel.status = "Rejected";
        rel.adminRejectReason = String(reason).trim();
        notifType = "rejected";
        notifTitle = "Release Rejected";
        notifMessage = `Your release "${rel.title}" was rejected: ${rel.adminRejectReason}`;
      } else {
        rel.status = "Changes Requested";
        rel.adminChangesRequired = String(reason).trim();
        notifType = "changes_requested";
        notifTitle = "Changes Requested";
        notifMessage = `Corrections required for "${rel.title}": ${rel.adminChangesRequired}`;
      }
      const notif = {
        id: `notif_${Date.now()}_${randomHex(3)}`,
        recipient_user_id: row.userId,
        release_id: rel.id,
        notification_type: notifType,
        title: notifTitle,
        message: notifMessage,
        admin_reason: reason?.trim() || notes?.trim() || "",
        release_title: rel.title,
        artist_name: rel.artist,
        artwork_url: rel.artworkUrl || rel.coverUrl,
        created_at: (/* @__PURE__ */ new Date()).toISOString(),
        expires_at: Date.now() + 48 * 36e5
      };
      await Promise.all([
        dbSaveDashboard(sql, row.userId, row.data),
        dbSaveNotification(sql, notif),
        dbSaveReviewHistory(sql, {
          id: `revh_${Date.now()}`,
          releaseId: rel.id,
          userId: row.userId,
          actorType: "SUPER_ADMIN",
          actorEmail: admin.email,
          previousStatus: prevStatus,
          newStatus: rel.status,
          action: `RELEASE_${action.toUpperCase()}`,
          reason: reason?.trim() || notes?.trim()
        }),
        dbSaveAuditLog(sql, {
          id: `aud_${Date.now()}`,
          actorEmail: admin.email,
          actorRole: "SUPER_ADMIN",
          action: `RELEASE_${action.toUpperCase()}`,
          entityType: "release",
          entityId: rel.id,
          details: `${rel.title} (${rel.artist}) -> ${rel.status}${reason ? ` | Reason: ${reason}` : ""}`,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        })
      ]);
      return c.json({ success: true, release: rel });
    }
  }
  return c.json({ error: "Release not found." }, 404);
});
superAdminRoutes.get("/api/super-admin/payments", requireSuperAdmin, async (c) => {
  const includeTest = c.req.query("includeTest") === "true";
  const snapshot = await loadLiveSnapshot(c.get("sql"), { includeTest });
  const orders = snapshot.orders.map((o) => ({
    orderId: o.orderId,
    userId: o.userId,
    userEmail: o.userEmail,
    userName: o.userName,
    planId: o.planId,
    planName: o.planName,
    planType: o.planType,
    amount: o.amount,
    currency: o.currency,
    status: o.status,
    paymentId: o.paymentId || "",
    failureReason: o.failureReason || "",
    createdAt: o.createdAt,
    paidAt: o.paidAt || "",
    refundedAt: o.refundedAt || "",
    refundReason: o.refundReason || "",
    isTestMode: Boolean(o.isTestMode || o.isTestRecord)
  })).sort((a2, b2) => new Date(b2.createdAt).getTime() - new Date(a2.createdAt).getTime());
  const paidOrders = orders.filter((o) => o.status === "paid");
  const totalRevenue = paidOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
  return c.json({
    orders,
    subscriptions: snapshot.subscriptions,
    summary: {
      totalOrders: orders.length,
      paidOrders: paidOrders.length,
      pendingOrders: orders.filter((o) => o.status === "created").length,
      failedOrders: orders.filter((o) => o.status === "failed" || o.status === "cancelled").length,
      refundedOrders: orders.filter((o) => o.status === "refunded").length,
      totalRevenue
    },
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});
superAdminRoutes.post("/api/super-admin/payments/:orderId/refund", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const order2 = await dbGetOrderById(sql, c.req.param("orderId"));
  if (!order2) return c.json({ error: "Payment order not found." }, 404);
  if (order2.status !== "paid") {
    return c.json({ error: "Only paid orders can be marked for refund." }, 400);
  }
  const { reason, revokeSubscription } = await parseJsonBody(c);
  const cleanReason = String(reason || "Refunded by Super Admin").trim();
  order2.status = "refunded";
  order2.refundedAt = (/* @__PURE__ */ new Date()).toISOString();
  order2.refundReason = cleanReason;
  await dbSaveOrder(sql, order2);
  const owner = await dbGetUserById(sql, order2.userId);
  if (owner) {
    const dash = await dbGetDashboard(sql, owner);
    dash.transactions = dash.transactions || [];
    dash.transactions.unshift({
      id: "tx-ref-" + Date.now().toString().slice(-6),
      type: "Refund",
      amount: order2.amount,
      description: `Refund for ${order2.planName} (${order2.orderId})`,
      status: "Completed",
      reference: order2.paymentId || order2.orderId,
      date: (/* @__PURE__ */ new Date()).toISOString().split("T")[0]
    });
    if (revokeSubscription && dash.subscription?.orderId === order2.orderId) {
      dash.subscription.status = "revoked";
      dash.subscription.autoRenew = false;
    }
    await dbSaveDashboard(sql, owner.id, dash);
  }
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: "PAYMENT_REFUNDED",
    entityType: "payment",
    entityId: order2.orderId,
    details: `Marked order ${order2.orderId} (\u20B9${order2.amount}) for ${order2.userEmail} as refunded. Reason: ${cleanReason}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({ success: true, order: order2 });
});
superAdminRoutes.get("/api/super-admin/support", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const [users, dashboards, contacts, feedbacks] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbGetPlatformSetting(sql, "contact_submissions"),
    dbGetPlatformSetting(sql, "artist_feedbacks")
  ]);
  const dashMap = new Map(dashboards.map((d2) => [d2.userId, d2.data]));
  const tickets = [];
  for (const u of users) {
    if (u.role === "SUPER_ADMIN") continue;
    const dash = dashMap.get(u.id);
    for (const t of dash?.tickets || []) {
      tickets.push({
        ...t,
        sourceType: "ticket",
        priority: t.priority || "Medium",
        assignedTo: t.assignedTo || "Unassigned",
        resolutionHistory: t.resolutionHistory || [],
        userId: u.id,
        userName: u.fullName,
        userEmail: u.email
      });
    }
  }
  return c.json({
    tickets,
    contacts: (Array.isArray(contacts) ? contacts : []).map((x2) => ({
      ...x2,
      sourceType: "contact",
      priority: x2.priority || "Medium",
      assignedTo: x2.assignedTo || "Unassigned",
      resolutionHistory: x2.resolutionHistory || [],
      status: x2.status || "Open"
    })),
    feedbacks: (Array.isArray(feedbacks) ? feedbacks : []).map((x2) => ({
      ...x2,
      sourceType: "feedback",
      priority: x2.priority || "Low",
      assignedTo: x2.assignedTo || "Unassigned",
      resolutionHistory: x2.resolutionHistory || [],
      status: x2.status || "Open"
    }))
  });
});
superAdminRoutes.post("/api/super-admin/support/:id/respond", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const id = c.req.param("id");
  const { sourceType, status, response, priority, assignedTo } = await parseJsonBody(c);
  if (!response || !String(response).trim()) {
    return c.json({ error: "Admin response message is required." }, 400);
  }
  const sql = c.get("sql");
  const validPriority = priority && ["Low", "Medium", "High", "Urgent"].includes(priority) ? priority : void 0;
  const historyEntry = {
    id: "hist_" + Date.now(),
    actor: admin.email,
    status: status || "Resolved",
    priority: validPriority,
    assignedTo: assignedTo?.trim() || void 0,
    note: response.trim(),
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  if (sourceType === "ticket") {
    const dashboards = await dbListDashboards(sql);
    for (const row of dashboards) {
      const ticket = (row.data?.tickets || []).find((t) => t.id === id);
      if (ticket) {
        ticket.status = status || "Resolved";
        if (validPriority) ticket.priority = validPriority;
        if (assignedTo !== void 0) ticket.assignedTo = assignedTo.trim() || "Unassigned";
        ticket.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        ticket.resolutionHistory = ticket.resolutionHistory || [];
        ticket.resolutionHistory.unshift(historyEntry);
        ticket.messages = ticket.messages || [];
        ticket.messages.push({
          sender: "Rudraatma Support (Super Admin)",
          text: response.trim(),
          time: (/* @__PURE__ */ new Date()).toISOString()
        });
        await dbSaveDashboard(sql, row.userId, row.data);
        await dbSaveAuditLog(sql, {
          id: "aud_" + Date.now(),
          actorEmail: admin.email,
          actorRole: "SUPER_ADMIN",
          action: "SUPPORT_TICKET_RESPONDED",
          entityType: "ticket",
          entityId: id,
          details: `Updated ticket ${id} to ${ticket.status}`,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        });
        return c.json({ success: true, item: ticket });
      }
    }
    return c.json({ error: "Support ticket not found." }, 404);
  }
  if (sourceType === "contact") {
    const contacts = await dbGetPlatformSetting(sql, "contact_submissions") || [];
    const contact = contacts.find((x2) => x2.id === id);
    if (!contact) return c.json({ error: "Contact inquiry not found." }, 404);
    contact.status = status || "Resolved";
    if (validPriority) contact.priority = validPriority;
    if (assignedTo !== void 0) contact.assignedTo = assignedTo.trim() || "Unassigned";
    contact.adminResponse = response.trim();
    contact.respondedAt = (/* @__PURE__ */ new Date()).toISOString();
    contact.resolutionHistory = contact.resolutionHistory || [];
    contact.resolutionHistory.unshift(historyEntry);
    await dbSavePlatformSetting(sql, "contact_submissions", contacts);
    return c.json({ success: true, item: contact });
  }
  const feedbacks = await dbGetPlatformSetting(sql, "artist_feedbacks") || [];
  const fb = feedbacks.find((x2) => x2.id === id);
  if (!fb) return c.json({ error: "Feedback record not found." }, 404);
  fb.status = status || "Resolved";
  fb.adminResponse = response.trim();
  fb.respondedAt = (/* @__PURE__ */ new Date()).toISOString();
  fb.resolutionHistory = fb.resolutionHistory || [];
  fb.resolutionHistory.unshift(historyEntry);
  await dbSavePlatformSetting(sql, "artist_feedbacks", feedbacks);
  return c.json({ success: true, item: fb });
});
superAdminRoutes.post("/api/super-admin/support/:id/ai-suggest", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const settings = await loadAiAutomationSettings(sql);
  const master = isAiMasterActive(settings);
  if (!master.allowed) {
    await appendAutomationLog(sql, {
      actorEmail: admin.email,
      actorRole: "SUPER_ADMIN",
      permissionKey: "aiBehaviour.aiMasterPaused",
      action: "AI_SUPPORT_REPLY_BLOCKED",
      targetType: "support_ticket",
      targetId: c.req.param("id"),
      status: "BLOCKED",
      details: master.reason || "AI Engine paused by Super Admin."
    });
    return c.json({ error: master.reason }, 403);
  }
  if (!settings.supportManagement.allowAiGenerateSupportReplies) {
    return c.json({ error: "Permission disabled: Allow AI to Generate Support Replies is turned OFF." }, 403);
  }
  const { subject, message, sourceType } = await parseJsonBody(c);
  if (!subject && !message) {
    return c.json({ error: "Ticket subject or message context required." }, 400);
  }
  const fallbackDraft = `Hello,

Thank you for contacting Rudraatma Music Distribution regarding "${subject || "your support inquiry"}". We have reviewed your message and our artist support team is actively looking into this.

Please ensure your release metadata and KYC details match your registered artist profile. We will update you shortly once processed.

Best regards,
Rudraatma Support Team`;
  if (!c.env.GEMINI_API_KEY?.trim()) {
    return c.json({ draft: fallbackDraft, aiStatus: "NOT_CONFIGURED" });
  }
  try {
    const res = await callGeminiJson(
      c.env,
      sql,
      {
        model: settings.aiBehaviour.activeModel,
        feature: "support_reply_draft",
        actorEmail: admin.email,
        entityId: c.req.param("id"),
        systemInstruction: "You are drafting a polite, accurate support reply for Rudraatma Music Distribution. Never promise refunds, guaranteed DSP dates, or policy exceptions.",
        prompt: `Source Type: ${sourceType || "ticket"}
Subject: ${subject || ""}
Message: ${message || ""}
Write ONLY the customer-ready plain text reply.`
      },
      c.get("fetcher")
    );
    return c.json({
      draft: res.text || fallbackDraft,
      aiStatus: "CONNECTED",
      model: res.model
    });
  } catch (err) {
    return c.json({ draft: fallbackDraft, aiStatus: "UNAVAILABLE", error: err?.message });
  }
});
superAdminRoutes.post("/api/super-admin/notifications/broadcast", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const { title, message, targetEmail } = await parseJsonBody(c);
  if (!title?.trim() || !message?.trim()) {
    return c.json({ error: "Broadcast title and message are required." }, 400);
  }
  const sql = c.get("sql");
  const users = await dbListUsers(sql);
  const recipients = users.filter((u) => {
    if (u.role === "SUPER_ADMIN") return false;
    if (targetEmail?.trim()) return u.email === targetEmail.trim().toLowerCase();
    return u.isActive && u.accountStatus !== "terminated";
  });
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let count = 0;
  for (const u of recipients) {
    await dbSaveNotification(sql, {
      id: `bcast_${Date.now()}_${randomHex(3)}`,
      recipient_user_id: u.id,
      release_id: "platform_broadcast",
      notification_type: "approved",
      title: title.trim(),
      message: message.trim(),
      release_title: "Platform Announcement",
      artist_name: "Rudraatma Music",
      created_at: nowIso,
      expires_at: Date.now() + 7 * 864e5
    });
    count++;
  }
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: "PLATFORM_BROADCAST_SENT",
    entityType: "notification",
    entityId: "broadcast",
    details: `Broadcast "${title.trim()}" delivered to ${count} artist account(s).`,
    timestamp: nowIso
  });
  return c.json({ success: true, deliveredCount: count });
});
superAdminRoutes.get("/api/super-admin/audit-logs", requireSuperAdmin, async (c) => {
  const q = String(c.req.query("q") || "").trim().toLowerCase();
  const sql = c.get("sql");
  const t0 = Date.now();
  const logs = await dbListAuditLogs(sql, 500);
  const filtered = q ? logs.filter(
    (l) => String(l.actorEmail || "").toLowerCase().includes(q) || String(l.action || "").toLowerCase().includes(q) || String(l.details || "").toLowerCase().includes(q) || String(l.entityId || "").toLowerCase().includes(q)
  ) : logs;
  return c.json({
    dataUnavailable: false,
    logs: filtered.slice(0, 300),
    total: filtered.length,
    _integrity: {
      dataSource: "postgresql-live",
      connectionStatus: "connected",
      lastSyncedAt: (/* @__PURE__ */ new Date()).toISOString(),
      latencyMs: Date.now() - t0
    }
  });
});
superAdminRoutes.get("/api/super-admin/settings", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const [settings, overrides] = await Promise.all([
    dbGetPlatformSettings(sql),
    dbGetPlatformSetting(sql, "plan_catalog_overrides")
  ]);
  const safeSettings = { ...settings };
  const twoFactorConfigured = Boolean(settings.adminTotpPinHash);
  delete safeSettings.adminTotpPinHash;
  return c.json({
    settings: { ...safeSettings, twoFactorConfigured },
    plans: Object.values(buildPlanCatalog(overrides || void 0)),
    emailConfig: getSafeEmailDiagnostics(c.env),
    gatewayConfig: {
      razorpayConfigured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim()),
      webhookConfigured: Boolean(c.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
      mode: c.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") ? "live" : "test"
    }
  });
});
superAdminRoutes.put("/api/super-admin/settings", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  const current = await dbGetPlatformSettings(sql);
  const patch = { ...body.settings || body || {} };
  delete patch.adminTotpPinHash;
  delete patch.twoFactorConfigured;
  const updated = mergeDeep(current, patch);
  if (typeof body.newAdminTwoFactorPin === "string" && body.newAdminTwoFactorPin.trim().length >= 4) {
    updated.adminTotpPinHash = await hashPassword(body.newAdminTwoFactorPin.trim());
    updated.adminTwoFactorEnabled = true;
  }
  await dbSavePlatformSetting(sql, "platform_settings", updated);
  if (body.planOverrides && typeof body.planOverrides === "object") {
    const existingOverrides = await dbGetPlatformSetting(sql, "plan_catalog_overrides") || {};
    const mergedOverrides = mergeDeep(existingOverrides, body.planOverrides);
    await dbSavePlatformSetting(sql, "plan_catalog_overrides", mergedOverrides);
  }
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: "PLATFORM_SETTINGS_UPDATED",
    entityType: "settings",
    entityId: "platform_settings",
    details: `Super Admin updated platform settings / service controls.`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  const safeUpdated = { ...updated };
  const twoFactorConfigured = Boolean(updated.adminTotpPinHash);
  delete safeUpdated.adminTotpPinHash;
  const overrides = await dbGetPlatformSetting(sql, "plan_catalog_overrides");
  return c.json({
    success: true,
    settings: { ...safeUpdated, twoFactorConfigured },
    plans: Object.values(buildPlanCatalog(overrides || void 0))
  });
});
function formatApprovalDto(a2) {
  const p = a2.payload || {};
  return {
    id: a2.id,
    actionType: a2.type,
    type: a2.type,
    targetType: a2.entityType,
    entityType: a2.entityType,
    targetId: a2.entityId,
    entityId: a2.entityId,
    title: a2.title,
    explanation: a2.description,
    description: a2.description,
    consequences: p._consequences || "Applies administrative change upon Owner confirmation.",
    proposedChanges: p._proposedChanges || p,
    payload: p,
    requestedBy: a2.requestedBy,
    status: a2.status === "PENDING" ? "PENDING_OWNER_APPROVAL" : a2.status,
    decidedBy: a2.decidedBy,
    decisionReason: a2.decisionReason,
    createdAt: a2.createdAt,
    decidedAt: a2.decidedAt
  };
}
__name(formatApprovalDto, "formatApprovalDto");
superAdminRoutes.get("/api/super-admin/approvals", requireSuperAdmin, async (c) => {
  const rows = await dbListApprovalRequests(c.get("sql"));
  const approvals = rows.map(formatApprovalDto);
  return c.json({
    approvals,
    pendingCount: approvals.filter((a2) => a2.status === "PENDING_OWNER_APPROVAL").length
  });
});
superAdminRoutes.post("/api/super-admin/approvals/propose", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const body = await parseJsonBody(c);
  const actionType = String(body.actionType || body.type || "").trim();
  const targetType = String(body.targetType || body.entityType || "platform").trim();
  const targetId = String(body.targetId || body.entityId || "").trim();
  const title = String(body.title || "").trim();
  const explanation = String(body.explanation || body.description || "").trim();
  if (!actionType || !ALLOWED_APPROVAL_ACTIONS.has(actionType)) {
    return c.json({ error: "Invalid or unsupported approval actionType." }, 400);
  }
  if (!title || !explanation) {
    return c.json({ error: "Proposal title and explanation are required." }, 400);
  }
  const sql = c.get("sql");
  const payloadObj = {
    ...body.payload || {},
    ...body.proposedChanges ? { _proposedChanges: body.proposedChanges } : {},
    ...body.consequences ? { _consequences: body.consequences } : {}
  };
  const record = {
    id: `apr_${Date.now()}_${randomHex(3)}`,
    type: actionType,
    entityType: targetType,
    entityId: targetId || "platform",
    title,
    description: explanation,
    payload: payloadObj,
    riskLevel: actionType.includes("TERMINATE") || actionType.includes("REFUND") || actionType.includes("REVOKE") ? "HIGH" : "MEDIUM",
    requestedBy: admin.email,
    status: "PENDING_OWNER_APPROVAL",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  await dbSaveApprovalRequest(sql, record);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: "OWNER_APPROVAL_PROPOSED",
    entityType: targetType,
    entityId: record.entityId,
    details: `Proposed "${title}" (${actionType}) \u2014 awaiting explicit owner confirmation.`,
    timestamp: record.createdAt
  });
  return c.json({ success: true, approval: formatApprovalDto(record) });
});
async function executeArtistProfileDecision(params) {
  const { sql, env, fetcher, userId, decision, reason, notes, actorEmail } = params;
  const user = await dbGetUserById(sql, userId);
  if (!user) return { ok: false, status: 404, error: "Artist account not found." };
  const submission = await dbGetArtistProfileSubmission(sql, userId);
  const profileData = submission?.profileData || user.artistProfile || {};
  const completion = computeArtistProfileCompletion(profileData);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let newStatus = "UNDER_REVIEW";
  if (decision === "approve") newStatus = "APPROVED";
  else if (decision === "reject") {
    if (!reason?.trim()) return { ok: false, status: 400, error: "A rejection reason is required." };
    newStatus = "REJECTED";
  } else if (decision === "request_changes") {
    if (!reason?.trim()) return { ok: false, status: 400, error: "Feedback explaining required changes is required." };
    newStatus = "CHANGES_REQUIRED";
  }
  user.artistProfile = profileData;
  user.artistProfileStatus = newStatus;
  await dbUpsertUser(sql, user);
  await dbSaveArtistProfileSubmission(sql, {
    id: submission?.id || `ap_${user.id}`,
    userId: user.id,
    userEmail: user.email,
    status: newStatus,
    completionPercent: completion.percent,
    profileData,
    reviewNotes: notes?.trim() || reason?.trim(),
    rejectionReason: newStatus === "REJECTED" || newStatus === "CHANGES_REQUIRED" ? reason?.trim() : void 0,
    reviewedBy: actorEmail,
    submittedAt: submission?.submittedAt || nowIso,
    reviewedAt: nowIso
  });
  let promoClaimed = null;
  if (newStatus === "APPROVED") {
    const settings = await dbGetPlatformSettings(sql);
    if (settings.first10PromoEnabled !== false) {
      const claimRes = await dbClaimFirst10PromoSlot(
        sql,
        {
          userId: user.id,
          userEmail: user.email,
          artistName: profileData.stageName || user.fullName,
          approvedBy: actorEmail,
          durationDays: settings.first10PromoDurationDays || 30,
          maxSlots: settings.first10PromoLimit || 10,
          notes: notes?.trim()
        }
      );
      if (claimRes.claimed && claimRes.allocation) {
        promoClaimed = claimRes.allocation;
        const dash = await dbGetDashboard(sql, user);
        const days = settings.first10PromoDurationDays || 30;
        dash.planId = "promo-first-10-monthly";
        user.selectedPlanId = "promo-first-10-monthly";
        dash.subscription = {
          status: "active",
          planId: "promo-first-10-monthly",
          planName: "First 10 Artists Complimentary Plan",
          billingFrequency: "monthly",
          startedAt: claimRes.allocation.grantedAt,
          expiresAt: claimRes.allocation.expiresAt,
          renewsAt: String(claimRes.allocation.expiresAt).split("T")[0],
          orderId: `PROMO-${claimRes.allocation.slotNumber}-${Date.now().toString().slice(-5)}`,
          amount: 0,
          autoRenew: false,
          paymentStatus: "Promotional Slot Activated",
          daysRemaining: days,
          isPromotional: true,
          promoSlotNumber: claimRes.allocation.slotNumber
        };
        await dbUpsertUser(sql, user);
        await dbSaveDashboard(sql, user.id, dash);
      }
    }
    await dbSaveNotification(sql, {
      id: `prof_ok_${Date.now()}_${randomHex(3)}`,
      recipient_user_id: user.id,
      release_id: "artist_profile",
      notification_type: "approved",
      title: promoClaimed ? `Profile Approved & First-10 Free Slot #${promoClaimed.slotNumber} Activated!` : "Artist Profile Approved!",
      message: promoClaimed ? `Your artist profile has been approved and complimentary 1-month distribution (up to 5 releases) is now active.` : "Your artist profile has been verified and approved by Rudraatma Music Distribution.",
      release_title: "Artist Profile Verification",
      artist_name: profileData.stageName || user.fullName,
      created_at: nowIso,
      expires_at: Date.now() + 7 * 864e5
    });
    await sendArtistNotificationEmail(
      env,
      sql,
      {
        email: user.email,
        subject: promoClaimed ? "Rudraatma Music: Artist Profile Approved + 1-Month Free Distribution Activated" : "Rudraatma Music: Artist Profile Approved",
        title: promoClaimed ? `Welcome to First-10 Free Plan (Slot #${promoClaimed.slotNumber})` : "Artist Profile Verified",
        body: promoClaimed ? `Congratulations ${user.fullName}! Your artist profile was approved and Slot #${promoClaimed.slotNumber} (1 month free, up to 5 releases) is now active.` : `Hello ${user.fullName}, your artist profile has been verified and approved.`,
        purpose: promoClaimed ? "promo_activated" : "profile_approved"
      },
      fetcher
    );
  } else if (newStatus === "REJECTED" || newStatus === "CHANGES_REQUIRED") {
    const isRej = newStatus === "REJECTED";
    await dbSaveNotification(sql, {
      id: `prof_rev_${Date.now()}_${randomHex(3)}`,
      recipient_user_id: user.id,
      release_id: "artist_profile",
      notification_type: isRej ? "rejected" : "changes_requested",
      title: isRej ? "Artist Profile Not Approved" : "Artist Profile Needs Updates",
      message: reason?.trim() || "Please review your artist profile details and resubmit.",
      admin_reason: reason?.trim(),
      release_title: "Artist Profile Verification",
      artist_name: profileData.stageName || user.fullName,
      created_at: nowIso,
      expires_at: Date.now() + 7 * 864e5
    });
    await sendArtistNotificationEmail(
      env,
      sql,
      {
        email: user.email,
        subject: isRej ? "Rudraatma Music: Artist Profile Rejected" : "Rudraatma Music: Profile Changes Requested",
        title: isRej ? "Artist Profile Not Approved" : "Updates Needed on Your Artist Profile",
        body: `Reason: ${reason?.trim() || "Updates required."}`,
        purpose: isRej ? "profile_rejected" : "profile_changes_requested"
      },
      fetcher
    );
  }
  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail,
    actorRole: "SUPER_ADMIN",
    action: `ARTIST_PROFILE_${newStatus}`,
    entityType: "ArtistProfile",
    entityId: user.id,
    details: `${actorEmail} marked artist profile ${user.email} -> ${newStatus}${promoClaimed ? ` (Promo Slot #${promoClaimed.slotNumber})` : ""}`,
    timestamp: nowIso
  });
  return {
    ok: true,
    status: 200,
    data: {
      success: true,
      status: newStatus,
      promoAllocation: promoClaimed
    }
  };
}
__name(executeArtistProfileDecision, "executeArtistProfileDecision");
superAdminRoutes.post("/api/super-admin/approvals/:id/execute", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const proposal = await dbGetApprovalRequestById(sql, c.req.param("id"));
  if (!proposal) return c.json({ error: "Approval proposal not found." }, 404);
  if (proposal.status !== "PENDING" && proposal.status !== "PENDING_OWNER_APPROVAL") {
    return c.json({ error: `Proposal already processed with status: ${proposal.status}` }, 400);
  }
  const { ownerConfirmed, reasonOverride } = await parseJsonBody(c);
  if (ownerConfirmed !== true) {
    return c.json(
      { error: "Explicit Owner confirmation (ownerConfirmed: true) is strictly required before executing any approved action." },
      400
    );
  }
  const payload = { ...proposal.payload || {}, reason: reasonOverride || proposal.payload?.reason };
  const actionType = proposal.type;
  const targetId = proposal.entityId;
  let executionResult = {};
  try {
    if (actionType === "KYC_APPROVE" || actionType === "KYC_REJECT" || actionType === "KYC_REQUEST_REUPLOAD") {
      const target = await dbGetUserById(sql, targetId) || await dbGetUserByEmail(sql, targetId);
      if (!target || !target.kyc) throw new Error("Target user or KYC submission not found.");
      const reason = String(payload.reason || "").trim();
      if (actionType !== "KYC_APPROVE" && !reason) {
        throw new Error("A clear reason is required to reject or request KYC re-upload.");
      }
      target.kyc.reviewedAt = (/* @__PURE__ */ new Date()).toISOString();
      target.kyc.reviewedBy = admin.email;
      if (actionType === "KYC_APPROVE") {
        target.kyc.status = "Approved";
        target.kyc.servicesUnlocked = true;
        target.kyc.rejectionReason = void 0;
      } else if (actionType === "KYC_REJECT") {
        target.kyc.status = "Rejected";
        target.kyc.servicesUnlocked = false;
        target.kyc.rejectionReason = reason;
      } else {
        target.kyc.status = "Reupload Required";
        target.kyc.servicesUnlocked = false;
        target.kyc.rejectionReason = reason;
      }
      await dbUpsertUser(sql, target);
      executionResult = { userId: target.id, kycStatus: target.kyc.status };
    } else if (actionType === "RELEASE_APPROVE" || actionType === "RELEASE_REJECT" || actionType === "RELEASE_REQUEST_CORRECTIONS" || actionType === "RELEASE_PUBLISH") {
      const dashboards = await dbListDashboards(sql);
      let foundRow = null;
      let rel = null;
      for (const row of dashboards) {
        const match2 = (row.data?.releases || []).find((r) => r.id === targetId);
        if (match2) {
          foundRow = row;
          rel = match2;
          break;
        }
      }
      if (!foundRow || !rel) throw new Error("Target release not found.");
      if (foundRow.userId === admin.id) {
        throw new Error("Administrators cannot approve, reject, or review their own releases.");
      }
      const reason = String(payload.reason || "").trim();
      if ((actionType === "RELEASE_REJECT" || actionType === "RELEASE_REQUEST_CORRECTIONS") && !reason) {
        throw new Error("A clear reason is required when rejecting or requesting corrections.");
      }
      rel.lastReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
      rel.reviewedByEmail = admin.email;
      if (actionType === "RELEASE_APPROVE") {
        rel.status = "Approved";
        rel.adminRejectReason = void 0;
        rel.adminChangesRequired = void 0;
      } else if (actionType === "RELEASE_PUBLISH") {
        rel.status = "Distributed";
        rel.distributedAt = (/* @__PURE__ */ new Date()).toISOString();
        rel.publishedAt = rel.distributedAt;
      } else if (actionType === "RELEASE_REJECT") {
        rel.status = "Rejected";
        rel.adminRejectReason = reason;
      } else {
        rel.status = "Changes Requested";
        rel.adminChangesRequired = reason;
      }
      await dbSaveDashboard(sql, foundRow.userId, foundRow.data);
      await dbSaveNotification(sql, {
        id: `notif_${Date.now()}_${randomHex(3)}`,
        recipient_user_id: foundRow.userId,
        release_id: rel.id,
        notification_type: rel.status === "Rejected" ? "rejected" : rel.status === "Changes Requested" ? "changes_requested" : "approved",
        title: `Release ${rel.status}`,
        message: `Your release "${rel.title}" is now ${rel.status}.`,
        admin_reason: reason,
        release_title: rel.title,
        artist_name: rel.artist,
        created_at: (/* @__PURE__ */ new Date()).toISOString(),
        expires_at: Date.now() + 48 * 36e5
      });
      executionResult = { releaseId: rel.id, status: rel.status };
    } else if (actionType === "RELEASE_METADATA_UPDATE") {
      const dashboards = await dbListDashboards(sql);
      let foundRow = null;
      let rel = null;
      for (const row of dashboards) {
        const match2 = (row.data?.releases || []).find((r) => r.id === targetId);
        if (match2) {
          foundRow = row;
          rel = match2;
          break;
        }
      }
      if (!foundRow || !rel) throw new Error("Target release not found.");
      const fields = payload.metadata || {};
      const allowedKeys = ["title", "artist", "label", "type", "upc", "language", "primaryGenre", "releaseDate"];
      const changed = [];
      for (const key of allowedKeys) {
        if (typeof fields[key] === "string" && fields[key].trim() !== "" && fields[key] !== rel[key]) {
          changed.push(`${key}: "${rel[key] || ""}" -> "${fields[key].trim()}"`);
          rel[key] = fields[key].trim();
        }
      }
      if (typeof fields.primaryIsrc === "string" && Array.isArray(rel.tracks) && rel.tracks[0]) {
        if (fields.primaryIsrc.trim() !== (rel.tracks[0].isrc || "")) {
          changed.push(`primaryIsrc: "${rel.tracks[0].isrc || ""}" -> "${fields.primaryIsrc.trim()}"`);
          rel.tracks[0].isrc = fields.primaryIsrc.trim();
        }
      }
      rel.lastReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
      await dbSaveDashboard(sql, foundRow.userId, foundRow.data);
      executionResult = { releaseId: rel.id, updatedFields: changed };
    } else if (actionType === "USER_SUSPEND" || actionType === "USER_TERMINATE" || actionType === "USER_REACTIVATE") {
      const target = await dbGetUserById(sql, targetId) || await dbGetUserByEmail(sql, targetId);
      if (!target) throw new Error("Target user not found.");
      if (target.role === "SUPER_ADMIN") throw new Error("Super Admin account cannot be modified.");
      if (actionType === "USER_SUSPEND") {
        target.accountStatus = "suspended";
        target.statusReason = String(payload.reason || "Suspended by Owner Approval");
        await dbDeleteUserSessions(sql, target.id);
      } else if (actionType === "USER_TERMINATE") {
        target.accountStatus = "terminated";
        target.statusReason = String(payload.reason || "Terminated by Owner Approval");
        await dbDeleteUserSessions(sql, target.id);
      } else {
        target.accountStatus = "active";
        target.statusReason = String(payload.reason || "Reactivated by Owner Approval");
      }
      await dbUpsertUser(sql, target);
      executionResult = { userId: target.id, accountStatus: target.accountStatus };
    } else if (actionType === "SUBSCRIPTION_MANAGE") {
      const target = await dbGetUserById(sql, targetId) || await dbGetUserByEmail(sql, targetId);
      if (!target) throw new Error("Target artist account not found.");
      const dash = await dbGetDashboard(sql, target);
      const operation = String(payload.operation || "activate");
      const now = /* @__PURE__ */ new Date();
      if (operation === "cancel") {
        if (!dash.subscription) throw new Error("User has no subscription record to cancel.");
        dash.subscription.status = "cancelled";
        dash.subscription.autoRenew = false;
        dash.subscription.cancelledAt = now.toISOString();
        dash.subscription.revocationReason = String(payload.reason || "Cancelled by Super Admin").trim();
        dash.subscription.daysRemaining = 0;
        await dbSaveDashboard(sql, target.id, dash);
        executionResult = { userId: target.id, status: "cancelled" };
      } else {
        const overrides = await dbGetPlatformSetting(sql, "plan_catalog_overrides");
        const catalog = buildPlanCatalog(overrides || void 0);
        const plan = catalog[String(payload.planId || "")];
        if (!plan) throw new Error("Valid planId is required.");
        const days = Number(payload.validityDays) || plan.validityDays || 30;
        const expiresAtIso = new Date(now.getTime() + days * 864e5).toISOString();
        dash.planId = plan.id;
        target.selectedPlanId = plan.id;
        dash.subscription = {
          status: "active",
          planId: plan.id,
          planName: plan.name,
          billingFrequency: plan.type,
          startedAt: now.toISOString(),
          expiresAt: expiresAtIso,
          renewsAt: expiresAtIso.split("T")[0],
          orderId: `GRANT-${Date.now().toString().slice(-6)}`,
          amount: 0,
          autoRenew: false,
          paymentStatus: "Owner Approved Grant",
          daysRemaining: days
        };
        await dbUpsertUser(sql, target);
        await dbSaveDashboard(sql, target.id, dash);
        executionResult = { userId: target.id, planId: plan.id, expiresAt: expiresAtIso };
      }
    } else if (actionType === "PAYMENT_REFUND") {
      const order2 = await dbGetOrderById(sql, targetId);
      if (!order2 || order2.status !== "paid") throw new Error("Paid order not found.");
      order2.status = "refunded";
      order2.refundedAt = (/* @__PURE__ */ new Date()).toISOString();
      order2.refundReason = String(payload.reason || "Refund approved by Owner").trim();
      await dbSaveOrder(sql, order2);
      executionResult = { orderId: order2.orderId, status: "refunded" };
    } else if (actionType === "PROFILE_APPROVE" || actionType === "PROFILE_REJECT" || actionType === "PROFILE_REQUEST_CHANGES") {
      const dec = actionType === "PROFILE_APPROVE" ? "approve" : actionType === "PROFILE_REJECT" ? "reject" : "request_changes";
      const profRes = await executeArtistProfileDecision({
        sql,
        env: c.env,
        fetcher: c.get("fetcher"),
        userId: targetId,
        decision: dec,
        reason: payload.reason,
        notes: payload.notes,
        actorEmail: admin.email
      });
      if (!profRes.ok) throw new Error(profRes.error || "Profile update failed.");
      executionResult = profRes.data;
    } else if (actionType === "PROMO_REVOKE") {
      const reason = String(payload.reason || "Revoked by Owner Approval").trim();
      const alloc = await dbRevokePromoSlot(sql, targetId, admin.email, reason);
      const user = await dbGetUserById(sql, targetId);
      if (user) {
        const dash = await dbGetDashboard(sql, user);
        if (dash.subscription?.isPromotional || dash.subscription?.planId === "promo-first-10-monthly") {
          dash.subscription.status = "revoked";
          dash.subscription.revokedAt = (/* @__PURE__ */ new Date()).toISOString();
          dash.subscription.revocationReason = reason;
          await dbSaveDashboard(sql, user.id, dash);
        }
      }
      executionResult = { userId: targetId, revoked: Boolean(alloc), allocation: alloc };
    } else if (actionType === "PAYOUT_COMPLETE" || actionType === "PAYOUT_REJECT") {
      const payouts = await dbGetPayoutRequests(sql);
      const payout = payouts.find((p) => p.id === targetId);
      if (!payout) throw new Error("Payout request not found.");
      payout.status = actionType === "PAYOUT_COMPLETE" ? "Completed" : "Rejected";
      payout.processedBy = admin.email;
      payout.processedAt = (/* @__PURE__ */ new Date()).toISOString();
      payout.notes = payload.reason || payout.notes;
      await dbSavePayoutRequest(sql, payout);
      if (actionType === "PAYOUT_COMPLETE") {
        await dbSaveLedgerEntry(sql, {
          id: `led_pout_${payout.id}`,
          userId: payout.userId,
          entryType: "PAYOUT_SETTLED",
          amountINR: payout.amountINR,
          status: "CLEARED",
          referenceId: payout.reference,
          description: `Settled payout ${payout.reference}`,
          source: "payout_settlement",
          createdBy: admin.email
        });
      }
      executionResult = { payoutId: payout.id, status: payout.status };
    } else if (actionType === "SETTINGS_UPDATE") {
      const current = await dbGetPlatformSettings(sql);
      const updated = mergeDeep(current, payload.settings || {});
      await dbSavePlatformSetting(sql, "platform_settings", updated);
      executionResult = { updated: true };
    } else if (actionType === "AI_SETTINGS_UPDATE") {
      const current = await dbGetAiSettings(sql);
      const updated = { ...current, ...payload.settings || {} };
      await dbSavePlatformSetting(sql, "ai_service_settings", updated);
      executionResult = { updated: true };
    }
    proposal.status = "EXECUTED";
    proposal.decidedBy = admin.email;
    proposal.decisionReason = payload.reason || "Approved by Owner";
    proposal.decidedAt = (/* @__PURE__ */ new Date()).toISOString();
    await dbSaveApprovalRequest(sql, proposal);
    await dbSaveAuditLog(sql, {
      id: "aud_" + Date.now(),
      actorEmail: admin.email,
      actorRole: "SUPER_ADMIN",
      action: "OWNER_APPROVAL_EXECUTED",
      entityType: proposal.entityType,
      entityId: proposal.entityId,
      details: `Executed owner-approved proposal "${proposal.title}" (${proposal.id}). Result: ${JSON.stringify(executionResult)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    return c.json({ success: true, approval: formatApprovalDto(proposal), executionResult });
  } catch (err) {
    return c.json({ error: err?.message || "Execution failed." }, 400);
  }
});
superAdminRoutes.post("/api/super-admin/approvals/:id/dismiss", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const proposal = await dbGetApprovalRequestById(sql, c.req.param("id"));
  if (!proposal) return c.json({ error: "Approval proposal not found." }, 404);
  proposal.status = "DISMISSED";
  proposal.decidedBy = admin.email;
  proposal.decidedAt = (/* @__PURE__ */ new Date()).toISOString();
  await dbSaveApprovalRequest(sql, proposal);
  await dbSaveAuditLog(sql, {
    id: "aud_" + Date.now(),
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: "OWNER_APPROVAL_DISMISSED",
    entityType: proposal.entityType,
    entityId: proposal.entityId,
    details: `Dismissed proposed action "${proposal.title}" (${proposal.id}).`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({ success: true, approval: formatApprovalDto(proposal) });
});
superAdminRoutes.post("/api/super-admin/ai-assistant/chat", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const { message, activeTab, activeSubmenu, history } = await parseJsonBody(c);
  if (!message || !String(message).trim()) {
    return c.json({ error: "Message is required." }, 400);
  }
  const autoCfg = await loadAiAutomationSettings(sql);
  const master = isAiMasterActive(autoCfg);
  if (!master.allowed) {
    await appendAutomationLog(sql, {
      actorEmail: admin.email,
      actorRole: "SUPER_ADMIN",
      permissionKey: "aiBehaviour.aiMasterPaused",
      action: "AI_ASSISTANT_CHAT_BLOCKED",
      targetType: "ai_assistant",
      targetId: "rudra_chat",
      status: "BLOCKED",
      details: master.reason || "AI Engine paused by Super Admin."
    });
    return c.json({ error: master.reason }, 403);
  }
  const sessionId = `sa_${admin.id}_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}`;
  await recordAiChatTurn(sql, autoCfg, {
    sessionId,
    actorEmail: admin.email,
    role: "user",
    content: String(message).trim(),
    activeTab,
    activeSubmenu
  });
  const snapshot = await loadLiveSnapshot(sql, { includeTest: false, includeAi: true });
  const intelligence = await buildPlatformIntelligence(c.env, sql, snapshot);
  const paidRevenue = snapshot.paidOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
  const activeModel = autoCfg.aiBehaviour.activeModel || "gemini-2.5-flash";
  if (!c.env.GEMINI_API_KEY?.trim()) {
    const reply = [
      `Namaste! Main Rudra hoon (Rudra AI \u2014 Intelligent Music Distribution Assistant). GEMINI_API_KEY is not configured, so here is a live Neon PostgreSQL summary:`,
      `\u2022 Users: ${snapshot.users.length} | Releases: ${snapshot.releases.length} | Verified Paid Revenue: \u20B9${paidRevenue.toLocaleString("en-IN")}`,
      `\u2022 Immediate Attention: ${intelligence.immediateAttention.length ? intelligence.immediateAttention.join(" | ") : "None"}`,
      `\u2022 Next Recommended Step: ${intelligence.nextSteps[0]?.title} \u2014 ${intelligence.nextSteps[0]?.recommendedSolution}`
    ].join("\n\n");
    await recordAiChatTurn(sql, autoCfg, {
      sessionId,
      actorEmail: admin.email,
      role: "assistant",
      content: reply,
      activeTab,
      activeSubmenu,
      model: activeModel,
      aiStatus: "NOT_CONFIGURED"
    });
    return c.json({
      reply,
      aiStatus: "NOT_CONFIGURED",
      model: activeModel,
      suggestedActions: intelligence.nextSteps.slice(0, 3).map((n) => ({
        title: n.title,
        actionType: n.suggestedActionType,
        targetId: n.targetId,
        severity: n.severity,
        explanation: n.technicalExplanation
      })),
      dataSource: snapshot.dataSource
    });
  }
  const contextSummary = {
    dataSource: snapshot.dataSource,
    usersCount: autoCfg.userPermissions.allowAiUserDataAccess ? snapshot.users.length : "RESTRICTED",
    releasesCount: snapshot.releases.length,
    pendingReleases: snapshot.releases.filter((r) => r.status === "Submitted" || r.status === "Under Review").length,
    paidOrdersCount: snapshot.paidOrders.length,
    paidRevenueINR: paidRevenue,
    immediateAttention: intelligence.immediateAttention,
    nextSteps: intelligence.nextSteps.slice(0, 5)
  };
  const recentHistory = Array.isArray(history) ? history.slice(-6).map((h2) => `${h2.role === "user" ? "Super Admin" : "Rudra AI"}: ${String(h2.content || "").slice(0, 400)}`).join("\n") : "";
  try {
    const aiRes = await callGeminiJson(
      c.env,
      sql,
      {
        model: activeModel,
        feature: "executive_assistant",
        actorEmail: admin.email,
        systemInstruction: "You are Rudra AI inside Rudraatma Command Center. Cite ONLY numbers from LIVE_CONTEXT. Never claim you executed any state change without Owner confirmation.",
        prompt: `LIVE_CONTEXT:
${JSON.stringify(contextSummary, null, 2)}
${recentHistory ? `
RECENT:
${recentHistory}
` : ""}
SUPER_ADMIN_MESSAGE: ${message.trim()}`
      },
      c.get("fetcher")
    );
    const reply = aiRes.text || "No response generated.";
    await recordAiChatTurn(sql, autoCfg, {
      sessionId,
      actorEmail: admin.email,
      role: "assistant",
      content: reply,
      activeTab,
      activeSubmenu,
      model: aiRes.model,
      aiStatus: "CONNECTED"
    });
    return c.json({
      reply,
      aiStatus: "CONNECTED",
      model: aiRes.model,
      usage: { totalTokens: aiRes.tokens || 0 },
      suggestedActions: intelligence.nextSteps.filter((n) => n.ownerApprovalRequired && n.suggestedActionType).slice(0, 3).map((n) => ({
        title: n.title,
        actionType: n.suggestedActionType,
        targetId: n.targetId,
        severity: n.severity,
        explanation: n.technicalExplanation
      })),
      dataSource: snapshot.dataSource
    });
  } catch (err) {
    return c.json({
      reply: `Gemini AI request failed (${err?.message || "API error"}). Live DB snapshot: ${snapshot.users.length} artists, ${snapshot.releases.length} releases, \u20B9${paidRevenue.toLocaleString("en-IN")} paid revenue.`,
      aiStatus: "UNAVAILABLE",
      error: err?.message,
      model: activeModel,
      suggestedActions: [],
      dataSource: snapshot.dataSource
    });
  }
});
superAdminRoutes.get("/api/super-admin/ai/usage", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const [stats, settings] = await Promise.all([dbGetAiUsageStats(sql), dbGetAiSettings(sql)]);
  const failedCalls = stats.logs.filter((l) => !l.success).length;
  return c.json({
    logs: stats.logs,
    summary: {
      totalCalls: stats.totalRequests,
      monthlyRequests: stats.monthlyRequests,
      successfulCalls: stats.totalRequests - failedCalls,
      failedCalls,
      totalTokens: stats.totalTokens,
      estimatedMonthlyCostUsd: stats.estimatedMonthlyCostUsd,
      activeModel: settings.geminiModel || "gemini-2.5-flash",
      geminiConfigured: Boolean(c.env.GEMINI_API_KEY?.trim())
    }
  });
});
superAdminRoutes.get("/api/super-admin/reports", requireSuperAdmin, async (c) => {
  const type = String(c.req.query("type") || "daily").toLowerCase();
  const format = String(c.req.query("format") || "json").toLowerCase();
  const includeTest = c.req.query("includeTest") === "true";
  const sql = c.get("sql");
  const [snapshot, aiStats] = await Promise.all([
    loadLiveSnapshot(sql, { includeTest, includeAi: true }),
    dbGetAiUsageStats(sql)
  ]);
  const generatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const windowDays = type === "daily" ? 1 : type === "weekly" ? 7 : type === "monthly" ? 30 : 3650;
  const cutoffMs = Date.now() - windowDays * 864e5;
  let report;
  if (type === "daily" || type === "weekly" || type === "monthly") {
    const usersInWindow = snapshot.users.filter((u) => new Date(u.createdAt).getTime() >= cutoffMs);
    const releasesInWindow = snapshot.releases.filter((r) => new Date(r.submittedAt || r.releaseDate || 0).getTime() >= cutoffMs);
    const paidInWindow = snapshot.paidOrders.filter((o) => new Date(o.paidAt || o.createdAt).getTime() >= cutoffMs);
    const revenueINR = paidInWindow.reduce((s, o) => s + Number(o.amount || 0), 0);
    const rows = [
      { metric: "New Registered Artists", value: usersInWindow.length },
      { metric: "Total Production Users", value: snapshot.users.length },
      { metric: "Releases Submitted in Window", value: releasesInWindow.length },
      { metric: "Verified Paid Orders in Window", value: paidInWindow.length },
      { metric: "Verified Paid Revenue (INR)", value: revenueINR },
      { metric: "Pending KYC Queue", value: snapshot.users.filter((u) => u.kyc?.status === "Pending").length }
    ];
    report = {
      ok: true,
      reportType: type,
      title: `${type.charAt(0).toUpperCase() + type.slice(1)} Platform Summary Report`,
      generatedAt,
      dataSource: snapshot.dataSource,
      windowDays,
      summary: { newUsers: usersInWindow.length, releasesSubmitted: releasesInWindow.length, paidOrders: paidInWindow.length, paidRevenueINR: revenueINR },
      headers: ["Metric", "Verified Value"],
      rows,
      csv: rowsToCsv(["Metric", "Verified Value"], rows.map((r) => [r.metric, r.value])),
      missingOrUnavailable: []
    };
  } else if (type === "users") {
    const rows = snapshot.users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      country: u.country,
      accountStatus: u.accountStatus || "active",
      kycStatus: u.kyc?.status || "Not Submitted",
      isActive: u.isActive ? "Verified" : "Unverified",
      createdAt: u.createdAt
    }));
    report = {
      ok: true,
      reportType: "users",
      title: "User Registration Report",
      generatedAt,
      dataSource: snapshot.dataSource,
      summary: { totalUsers: rows.length, active: rows.filter((r) => r.accountStatus === "active").length },
      headers: ["User ID", "Full Name", "Email", "Country", "Account Status", "KYC Status", "Email Verified", "Registered At"],
      rows,
      csv: rowsToCsv(
        ["User ID", "Full Name", "Email", "Country", "Account Status", "KYC Status", "Email Verified", "Registered At"],
        rows.map((r) => [r.id, r.fullName, r.email, r.country, r.accountStatus, r.kycStatus, r.isActive, r.createdAt])
      ),
      missingOrUnavailable: []
    };
  } else if (type === "releases") {
    const rows = snapshot.releases.map((r) => ({
      id: r.id,
      title: r.title,
      artist: r.artist,
      ownerEmail: r.ownerEmail,
      type: r.type,
      upc: r.upc || "Pending",
      tracksCount: r.tracks?.length || 0,
      status: r.status,
      submittedAt: r.submittedAt || ""
    }));
    report = {
      ok: true,
      reportType: "releases",
      title: "Release Operations Report",
      generatedAt,
      dataSource: snapshot.dataSource,
      summary: { totalReleases: rows.length },
      headers: ["Release ID", "Title", "Artist", "Owner Email", "Format", "UPC", "Tracks", "Status", "Submitted At"],
      rows,
      csv: rowsToCsv(
        ["Release ID", "Title", "Artist", "Owner Email", "Format", "UPC", "Tracks", "Status", "Submitted At"],
        rows.map((r) => [r.id, r.title, r.artist, r.ownerEmail, r.type, r.upc, r.tracksCount, r.status, r.submittedAt])
      ),
      missingOrUnavailable: []
    };
  } else if (type === "revenue") {
    const rows = snapshot.orders.map((o) => ({
      orderId: o.orderId,
      paymentId: o.paymentId || "\u2014",
      userEmail: o.userEmail,
      planName: o.planName,
      amountINR: Number(o.amount || 0),
      status: o.status,
      countedInRevenue: o.status === "paid" ? "YES" : "NO",
      createdAt: o.createdAt
    }));
    report = {
      ok: true,
      reportType: "revenue",
      title: "Verified Revenue Report",
      generatedAt,
      dataSource: snapshot.dataSource,
      summary: {
        totalOrders: rows.length,
        paidOrders: snapshot.paidOrders.length,
        verifiedPaidRevenueINR: snapshot.paidOrders.reduce((s, o) => s + Number(o.amount || 0), 0)
      },
      headers: ["Order ID", "Payment ID", "Customer Email", "Plan", "Amount (INR)", "Order Status", "Counted In Revenue", "Timestamp"],
      rows,
      csv: rowsToCsv(
        ["Order ID", "Payment ID", "Customer Email", "Plan", "Amount (INR)", "Order Status", "Counted In Revenue", "Timestamp"],
        rows.map((r) => [r.orderId, r.paymentId, r.userEmail, r.planName, r.amountINR, r.status, r.countedInRevenue, r.createdAt])
      ),
      missingOrUnavailable: []
    };
  } else if (type === "security") {
    const rows = snapshot.auditLogs.slice(0, 200);
    report = {
      ok: true,
      reportType: "security",
      title: "Security & Audit Trail Report",
      generatedAt,
      dataSource: snapshot.dataSource,
      summary: { totalLoggedEvents: snapshot.auditLogs.length },
      headers: ["Event ID", "Timestamp", "Actor", "Role", "Action", "Entity", "Details"],
      rows,
      csv: rowsToCsv(
        ["Event ID", "Timestamp", "Actor", "Role", "Action", "Entity", "Details"],
        rows.map((r) => [r.id, r.timestamp, r.actorEmail, r.actorRole, r.action, r.entityType, r.details])
      ),
      missingOrUnavailable: []
    };
  } else {
    const rows = aiStats.logs;
    report = {
      ok: true,
      reportType: "ai",
      title: "AI Activity & Usage Report",
      generatedAt,
      dataSource: snapshot.dataSource,
      summary: {
        totalAiReviewScans: snapshot.aiJobs.length,
        completedReviews: snapshot.aiResults.length,
        assistantAndApiCalls: rows.length,
        totalTokensLogged: aiStats.totalTokens
      },
      headers: ["ID", "Feature", "Model", "Total Tokens", "Actor", "Success", "Timestamp"],
      rows,
      csv: rowsToCsv(
        ["ID", "Feature", "Model", "Total Tokens", "Actor", "Success", "Timestamp"],
        rows.map((r) => [r.id, r.feature, r.model, r.totalTokens, r.actorEmail || "system", r.success, r.createdAt])
      ),
      missingOrUnavailable: []
    };
  }
  if (format === "csv") {
    return new Response(report.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rudraatma-${type}-report.csv"`
      }
    });
  }
  return c.json(report);
});
superAdminRoutes.get("/api/super-admin/search", requireSuperAdmin, async (c) => {
  const q = String(c.req.query("q") || "").trim().toLowerCase();
  const includeTest = c.req.query("includeTest") === "true";
  if (!q || q.length < 2) {
    return c.json({ users: [], releases: [], orders: [], tickets: [], actions: [] });
  }
  const snapshot = await loadLiveSnapshot(c.get("sql"), { includeTest });
  const matchedUsers = snapshot.users.filter((u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.id.toLowerCase().includes(q)).slice(0, 6).map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    accountStatus: u.accountStatus || "active",
    kycStatus: u.kyc?.status || "Not Submitted"
  }));
  const matchedReleases = snapshot.releases.filter((r) => r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q) || (r.upc || "").toLowerCase().includes(q)).slice(0, 6).map((r) => ({ id: r.id, title: r.title, artist: r.artist, status: r.status, upc: r.upc || "" }));
  const matchedOrders = snapshot.orders.filter((o) => o.orderId.toLowerCase().includes(q) || (o.paymentId || "").toLowerCase().includes(q) || o.userEmail.toLowerCase().includes(q)).slice(0, 6).map((o) => ({ orderId: o.orderId, paymentId: o.paymentId || "", userEmail: o.userEmail, planName: o.planName, amount: o.amount, status: o.status }));
  const tickets = [];
  for (const u of snapshot.users) {
    const dash = snapshot.dashboards.get(u.id);
    for (const t of dash?.tickets || []) {
      if (t.subject.toLowerCase().includes(q) || t.id.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) {
        tickets.push({ id: t.id, subject: t.subject, userEmail: u.email, status: t.status || "Open", sourceType: "ticket" });
      }
    }
  }
  const actions = [
    { id: "overview", label: "Overview / Executive Dashboard", tab: "overview", submenu: "executive-overview" },
    { id: "users", label: "User Management & Accounts", tab: "users", submenu: "all-users" },
    { id: "kyc", label: "KYC Verification Queue", tab: "users", submenu: "kyc-pending" },
    { id: "releases", label: "Music & Release Management", tab: "releases", submenu: "all-releases" },
    { id: "finance", label: "Royalty & Finance / Payouts", tab: "finance", submenu: "financial-overview" },
    { id: "settings", label: "Settings, Email & Backups", tab: "settings", submenu: "general-settings" }
  ].filter((a2) => a2.label.toLowerCase().includes(q) || a2.tab.includes(q));
  return c.json({ users: matchedUsers, releases: matchedReleases, orders: matchedOrders, tickets: tickets.slice(0, 6), actions });
});
superAdminRoutes.get("/api/super-admin/notifications", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const [snapshot, approvals, emailQueue] = await Promise.all([
    loadLiveSnapshot(sql, { includeTest: false }),
    dbListApprovalRequests(sql),
    dbGetEmailQueueStats(sql)
  ]);
  const items = [];
  const pendingKyc = snapshot.users.filter((u) => u.kyc?.status === "Pending");
  if (pendingKyc.length > 0) {
    items.push({
      id: "n_kyc_pending",
      severity: "high",
      title: `${pendingKyc.length} KYC Verification(s) Pending`,
      detail: `${pendingKyc[0].fullName} awaiting approval`,
      tab: "users",
      submenu: "kyc-pending",
      timestamp: pendingKyc[0].kyc?.submittedAt || pendingKyc[0].createdAt
    });
  }
  const pendingReleases = snapshot.releases.filter((r) => r.status === "Submitted" || r.status === "Under Review");
  if (pendingReleases.length > 0) {
    items.push({
      id: "n_rel_pending",
      severity: "high",
      title: `${pendingReleases.length} Release(s) Awaiting Review`,
      detail: `Latest: "${pendingReleases[0].title}"`,
      tab: "releases",
      submenu: "pending-releases",
      timestamp: pendingReleases[0].submittedAt || (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  const pendingApprovals = approvals.filter((a2) => a2.status === "PENDING" || a2.status === "PENDING_OWNER_APPROVAL");
  if (pendingApprovals.length > 0) {
    items.push({
      id: "n_apr_pending",
      severity: "critical",
      title: `${pendingApprovals.length} Action(s) Need Owner Approval`,
      detail: pendingApprovals[0].title,
      tab: "security",
      submenu: "owner-approvals",
      timestamp: pendingApprovals[0].createdAt
    });
  }
  if (emailQueue.failed > 0) {
    items.push({
      id: "n_email_failed",
      severity: "high",
      title: `${emailQueue.failed} Failed Email Delivery Job(s)`,
      detail: "Check Apps Script configuration in System Health",
      tab: "health",
      submenu: "email-status",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  return c.json({ items, unreadCount: items.length });
});
superAdminRoutes.get("/api/super-admin/system-health", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const emailDiag = getSafeEmailDiagnostics(c.env);
  const t0 = Date.now();
  let dbHealthy = true;
  let dbError = null;
  try {
    await sql.query("SELECT 1");
  } catch (err) {
    dbHealthy = false;
    dbError = err?.message || "Database ping failed";
  }
  const [emailQueue, aiSettings, aiAuditLogs] = await Promise.all([
    dbGetEmailQueueStats(sql).catch(() => ({ queued: 0, sent: 0, failed: 0, recent: [] })),
    dbGetAiSettings(sql),
    dbListAiAuditLogs(sql, 40)
  ]);
  return c.json({
    checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
    runtime: {
      nodeVersion: "cloudflare-workers-v8",
      platform: "cloudflare-workers",
      uptimeSeconds: 0,
      environment: c.env.NODE_ENV || "production",
      memoryMB: { rss: 0, heapUsed: 0, heapTotal: 0 }
    },
    database: {
      mode: resolveDatabaseUrl(c.env) ? "postgresql" : "mock-sql",
      healthy: dbHealthy,
      latencyMs: Date.now() - t0,
      pool: null,
      error: dbError
    },
    storage: {
      provider: getStorageProviderName(c.env),
      s3Configured: Boolean(c.env.S3_BUCKET && c.env.S3_ACCESS_KEY_ID && c.env.S3_SECRET_ACCESS_KEY)
    },
    email: {
      ...emailDiag,
      queue: emailQueue
    },
    integrations: {
      razorpayConfigured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim()),
      razorpayWebhookConfigured: Boolean(c.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
      geminiConfigured: Boolean(c.env.GEMINI_API_KEY?.trim()),
      geminiModel: aiSettings.geminiModel || "gemini-2.5-flash",
      acoustIdConfigured: Boolean(c.env.ACOUSTID_API_KEY?.trim()),
      ffmpeg: { installed: false, reason: "Native binary unavailable in Cloudflare Workers isolate" },
      chromaprint: { installed: false, reason: "Native binary unavailable in Cloudflare Workers isolate" }
    },
    serverLogs: aiAuditLogs.slice(0, 30)
  });
});
superAdminRoutes.get("/api/super-admin/distribution", requireSuperAdmin, async (c) => {
  const includeTest = c.req.query("includeTest") === "true";
  const snapshot = await loadLiveSnapshot(c.get("sql"), { includeTest });
  const deliveries = snapshot.releases.map((r) => ({
    releaseId: r.id,
    title: r.title,
    artist: r.artist,
    ownerEmail: r.ownerEmail,
    upc: r.upc || "Not Assigned",
    tracksCount: Array.isArray(r.tracks) ? r.tracks.length : 1,
    releaseStatus: r.status,
    deliveryState: r.status === "Rejected" || r.status === "Action Required" ? "Held / Action Required" : ["Live", "Published", "Delivered", "Distributed"].includes(r.status) ? "Internal Catalog Live (External DSP Feed Not Configured)" : r.status === "Approved" ? "Ready for Delivery Queue" : "In Review Queue",
    submittedAt: r.submittedAt || r.releaseDate || "",
    lastUpdatedAt: r.lastReviewedAt || r.distributedAt || r.submittedAt || ""
  }));
  return c.json({
    aggregatorConfigured: false,
    providers: [
      { id: "spotify", name: "Spotify for Artists Feed", type: "DSP Aggregator", status: "Not Configured", details: "Requires DDEX partner feed credentials." },
      { id: "apple", name: "Apple Music / iTunes Producer", type: "DSP Aggregator", status: "Not Configured", details: "Requires Apple delivery partner credentials." },
      { id: "youtube-oac", name: "YouTube Data API v3", type: "OAuth 2.0 Channel Link", status: c.env.YOUTUBE_CLIENT_ID ? "Configured" : "Not Configured", details: "YouTube OAuth 2.0 channel verification." }
    ],
    deliveries,
    summary: {
      totalReleases: deliveries.length,
      readyForQueue: deliveries.filter((d2) => d2.releaseStatus === "Approved").length,
      catalogLive: deliveries.filter((d2) => ["Live", "Published", "Delivered", "Distributed"].includes(d2.releaseStatus)).length,
      heldOrRejected: deliveries.filter((d2) => d2.releaseStatus === "Rejected" || d2.releaseStatus === "Action Required").length
    }
  });
});
superAdminRoutes.get("/api/super-admin/security-overview", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const now = Date.now();
  const [sessions, loginAttempts, users, settings] = await Promise.all([
    dbListActiveSessions(sql, now),
    dbListLoginAttempts(sql),
    dbListUsers(sql),
    dbGetPlatformSettings(sql)
  ]);
  const userMap = new Map(users.map((u) => [u.id, u]));
  const activeAdminSessions = sessions.filter((s) => userMap.get(s.userId)?.role === "SUPER_ADMIN").map((s) => {
    const u = userMap.get(s.userId);
    return {
      tokenPrefix: s.token.slice(0, 12) + "...",
      email: u.email,
      role: u.role,
      loginAt: new Date(s.createdAt || s.expiresAt).toISOString(),
      lastActivityAt: new Date(s.lastSeenAt || s.expiresAt).toISOString(),
      twoFactorVerified: Boolean(settings.adminTwoFactorEnabled)
    };
  });
  return c.json({
    activeAdminSessions,
    totalActiveUserSessions: sessions.length,
    twoFactorEnabled: Boolean(settings.adminTwoFactorEnabled && settings.adminTotpPinHash),
    failedLogins: loginAttempts.map((a2) => ({
      key: a2.email,
      count: a2.count,
      locked: a2.lockedUntil > now,
      lockedUntil: a2.lockedUntil > now ? new Date(a2.lockedUntil).toISOString() : null,
      lastAttempt: a2.lastAttempt ? new Date(a2.lastAttempt).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
    })),
    rbacMatrix: [
      { role: "SUPER_ADMIN", scope: "Full Platform Governance", dashboardAccess: true, kycReview: true, releaseReview: true, financeAndRefunds: true, settingsAndWebsite: true },
      { role: "admin", scope: "Standard Catalog Admin", dashboardAccess: false, kycReview: false, releaseReview: true, financeAndRefunds: false, settingsAndWebsite: false },
      { role: "artist / label_manager", scope: "Creator Workspace Only", dashboardAccess: false, kycReview: false, releaseReview: false, financeAndRefunds: false, settingsAndWebsite: false }
    ]
  });
});
superAdminRoutes.get("/api/super-admin/artist-profiles", requireSuperAdmin, async (c) => {
  const includeTest = c.req.query("includeTest") === "true";
  const statusFilter = String(c.req.query("status") || "all").toLowerCase();
  const q = String(c.req.query("q") || "").trim().toLowerCase();
  const sql = c.get("sql");
  const [users, submissions, promotions] = await Promise.all([
    dbListUsers(sql),
    dbListArtistProfileSubmissions(sql),
    dbListPromotions(sql)
  ]);
  const subMap = new Map(submissions.map((s) => [s.userId, s]));
  const promoMap = new Map(promotions.map((p) => [p.userId, p]));
  const sevenDaysAgo = Date.now() - 7 * 864e5;
  const enriched = users.filter((u) => u.role !== "SUPER_ADMIN").filter((u) => includeTest || !isTestOrDemoUser(u)).map((u) => {
    const sub = subMap.get(u.id);
    const profileData = sub?.profileData || u.artistProfile || {};
    const completion = computeArtistProfileCompletion(profileData);
    const normStatus = normalizeProfileStatus(sub?.status || u.artistProfileStatus);
    return {
      userId: u.id,
      fullName: u.fullName,
      email: u.email,
      country: u.country,
      isActive: u.isActive,
      accountStatus: u.accountStatus || "active",
      createdAt: u.createdAt,
      displayName: profileData.stageName || profileData.displayName || u.fullName,
      legalName: profileData.legalName || u.fullName,
      primaryGenre: profileData.primaryGenre || "\u2014",
      city: profileData.city || "\u2014",
      completionPercent: completion.percent,
      missingFields: completion.missingFields,
      profileStatus: normStatus,
      profileData,
      submittedAt: sub?.submittedAt,
      reviewedAt: sub?.reviewedAt,
      reviewedBy: sub?.reviewedBy,
      rejectionReason: sub?.rejectionReason,
      promoAllocation: promoMap.get(u.id) || null
    };
  });
  const counts = {
    totalArtists: enriched.length,
    newRegistrations: enriched.filter((x2) => new Date(x2.createdAt).getTime() >= sevenDaysAgo).length,
    incomplete: enriched.filter((x2) => x2.profileStatus === "DRAFT").length,
    pendingReview: enriched.filter((x2) => x2.profileStatus === "PENDING_REVIEW" || x2.profileStatus === "UNDER_REVIEW").length,
    approved: enriched.filter((x2) => x2.profileStatus === "APPROVED").length,
    rejectedOrChanges: enriched.filter((x2) => x2.profileStatus === "REJECTED" || x2.profileStatus === "CHANGES_REQUIRED").length
  };
  const items = enriched.filter((x2) => {
    if (statusFilter === "new" && new Date(x2.createdAt).getTime() < sevenDaysAgo) return false;
    if (statusFilter === "incomplete" && x2.profileStatus !== "DRAFT") return false;
    if (statusFilter === "pending" && x2.profileStatus !== "PENDING_REVIEW" && x2.profileStatus !== "UNDER_REVIEW") return false;
    if (statusFilter === "approved" && x2.profileStatus !== "APPROVED") return false;
    if (statusFilter === "rejected" && x2.profileStatus !== "REJECTED" && x2.profileStatus !== "CHANGES_REQUIRED") return false;
    if (q && !x2.displayName.toLowerCase().includes(q) && !x2.legalName.toLowerCase().includes(q) && !x2.email.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
  return c.json({ items, counts, dataUnavailable: false });
});
superAdminRoutes.post("/api/super-admin/artist-profiles/:userId/review", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const { decision, reason, notes } = await parseJsonBody(c);
  if (!decision || !["approve", "reject", "request_changes", "under_review"].includes(decision)) {
    return c.json({ error: "Invalid profile review decision." }, 400);
  }
  const result = await executeArtistProfileDecision({
    sql: c.get("sql"),
    env: c.env,
    fetcher: c.get("fetcher"),
    userId: c.req.param("userId"),
    decision,
    reason,
    notes,
    actorEmail: admin.email
  });
  return c.json(result.ok ? result.data : { error: result.error }, result.status);
});
superAdminRoutes.get("/api/super-admin/promotions", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const [settings, promotions, users, submissions] = await Promise.all([
    dbGetPlatformSettings(sql),
    dbListPromotions(sql),
    dbListUsers(sql),
    dbListArtistProfileSubmissions(sql)
  ]);
  const totalSlots = settings.first10PromoLimit || 10;
  const allocatedUserIds = new Set(promotions.map((p) => p.userId));
  const subMap = new Map(submissions.map((s) => [s.userId, s]));
  const approvedPromotions = promotions.map((p) => ({
    ...p,
    artistDisplayName: p.artistName,
    activatedAt: p.grantedAt
  }));
  const eligibleApplications = users.filter((u) => u.role !== "SUPER_ADMIN" && !isTestOrDemoUser(u) && !allocatedUserIds.has(u.id)).map((u) => {
    const sub = subMap.get(u.id);
    const norm = normalizeProfileStatus(sub?.status || u.artistProfileStatus);
    return {
      userId: u.id,
      displayName: sub?.profileData?.stageName || u.fullName,
      email: u.email,
      profileStatus: norm
    };
  }).filter((x2) => x2.profileStatus === "PENDING_REVIEW" || x2.profileStatus === "UNDER_REVIEW");
  const slotsUsed = promotions.filter((p) => p.status !== "REVOKED").length;
  return c.json({
    totalSlots,
    slotsUsed,
    slotsRemaining: Math.max(0, totalSlots - slotsUsed),
    activeCount: promotions.filter((p) => p.status === "ACTIVE").length,
    expiredCount: promotions.filter((p) => p.status === "EXPIRED").length,
    revokedCount: promotions.filter((p) => p.status === "REVOKED").length,
    approvedPromotions,
    eligibleApplications
  });
});
superAdminRoutes.post("/api/super-admin/promotions/:userId/revoke", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const userId = c.req.param("userId");
  const { reason } = await parseJsonBody(c);
  if (!reason || !String(reason).trim()) {
    return c.json({ error: "Revocation reason is required." }, 400);
  }
  const revoked = await dbRevokePromoSlot(sql, userId, admin.email, reason.trim());
  if (!revoked) return c.json({ error: "Promotional allocation not found for this artist." }, 404);
  const user = await dbGetUserById(sql, userId);
  if (user) {
    const dash = await dbGetDashboard(sql, user);
    if (dash.subscription?.isPromotional || dash.subscription?.planId === "promo-first-10-monthly") {
      dash.subscription.status = "revoked";
      dash.subscription.revokedAt = (/* @__PURE__ */ new Date()).toISOString();
      dash.subscription.revocationReason = reason.trim();
      await dbSaveDashboard(sql, user.id, dash);
    }
  }
  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: "PROMO_SLOT_REVOKED",
    entityType: "promotional_allocation",
    entityId: userId,
    details: `Revoked promo slot #${revoked.slotNumber}. Reason: ${reason.trim()}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  return c.json({ success: true, allocation: revoked });
});
superAdminRoutes.get("/api/super-admin/financial-governance", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const [users, statements, payouts, ledger] = await Promise.all([
    dbListUsers(sql),
    dbGetVerifiedRoyaltyStatements(sql),
    dbGetPayoutRequests(sql),
    dbGetLedgerEntries(sql)
  ]);
  const artistBalances = await Promise.all(
    users.filter((u) => u.role !== "SUPER_ADMIN" && !isTestOrDemoUser(u)).map(async (u) => {
      const fin = await computeRealFinancialSummary(sql, u.id);
      const projected = ledger.filter((e) => e.userId === u.id && String(e.entryType).toUpperCase() === "ROYALTY_PROJECTED").reduce((s, e) => s + Number(e.amountINR || 0), 0);
      return {
        userId: u.id,
        displayName: u.artistProfile?.stageName || u.fullName,
        email: u.email,
        clearedBalance: fin.clearedBalance,
        pendingRoyalties: fin.pendingRoyaltyHold,
        projectedRoyalties: Math.round(projected * 100) / 100,
        completedPayouts: fin.settledPayouts
      };
    })
  );
  return c.json({
    artistBalances,
    pendingSettlements: payouts.filter((p) => p.status === "Pending" || p.status === "Processing"),
    successfulPayouts: payouts.filter((p) => p.status === "Completed"),
    verifiedStatements: statements
  });
});
superAdminRoutes.post("/api/super-admin/financial-governance/statements", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const body = await parseJsonBody(c);
  if (!body.userId || !body.month || body.netRoyalty === void 0) {
    return c.json({ error: "userId, month, and netRoyalty are required." }, 400);
  }
  const artist = await dbGetUserById(sql, body.userId);
  if (!artist) return c.json({ error: "Artist user not found." }, 404);
  const statementId = `STMT-${body.month}-${randomHex(3).toUpperCase()}`;
  const status = body.status || "Cleared";
  const netRoyalty = Number(body.netRoyalty || 0);
  const grossRoyalty = Number(body.grossRoyalty || netRoyalty);
  const streams = Number(body.streams || 0);
  await dbSaveVerifiedRoyaltyStatement(sql, {
    id: statementId,
    userId: artist.id,
    month: body.month,
    monthLabel: body.monthLabel || body.month,
    status,
    grossRoyalty,
    netRoyalty,
    streams,
    dspBreakdown: body.dspBreakdown || {},
    statementRef: statementId,
    verifiedBy: admin.email
  });
  if (netRoyalty > 0) {
    await dbSaveLedgerEntry(sql, {
      id: `led_stmt_${statementId}`,
      userId: artist.id,
      entryType: status === "Projected" ? "ROYALTY_PROJECTED" : "ROYALTY_CREDIT",
      amountINR: netRoyalty,
      status: status === "Cleared" ? "CLEARED" : "PENDING",
      referenceId: statementId,
      statementMonth: body.month,
      description: `DSP Royalty Statement (${body.monthLabel || body.month})`,
      source: "dsp_statement",
      createdBy: admin.email
    });
  }
  return c.json({ success: true, statementId });
});
superAdminRoutes.post("/api/super-admin/financial-governance/payouts/:payoutId/process", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const payouts = await dbGetPayoutRequests(sql);
  const payout = payouts.find((p) => p.id === c.req.param("payoutId"));
  if (!payout) return c.json({ error: "Payout request not found." }, 404);
  const { action, notes } = await parseJsonBody(c);
  if (!action || !["complete", "reject"].includes(action)) {
    return c.json({ error: "Action must be complete or reject." }, 400);
  }
  payout.status = action === "complete" ? "Completed" : "Rejected";
  payout.processedBy = admin.email;
  payout.processedAt = (/* @__PURE__ */ new Date()).toISOString();
  if (notes?.trim()) payout.notes = notes.trim();
  await dbSavePayoutRequest(sql, payout);
  if (action === "complete") {
    await dbSaveLedgerEntry(sql, {
      id: `led_pout_${payout.id}`,
      userId: payout.userId,
      entryType: "PAYOUT_SETTLED",
      amountINR: payout.amountINR,
      status: "CLEARED",
      referenceId: payout.reference,
      description: `Payout settled (${payout.method}) - ${payout.reference}`,
      source: "payout_settlement",
      createdBy: admin.email
    });
  }
  return c.json({ success: true, payout });
});
superAdminRoutes.get("/api/super-admin/infrastructure", requireSuperAdmin, async (c) => {
  const sql = c.get("sql");
  const t0 = Date.now();
  const [users, dashboards, orders, promotions, emailQueue] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql),
    dbListPromotions(sql),
    dbGetEmailQueueStats(sql)
  ]);
  return c.json({
    runtime: "cloudflare-workers",
    database: {
      provider: "neon-postgresql-serverless",
      latencyMs: Date.now() - t0,
      healthy: true
    },
    counters: {
      users: users.length,
      dashboards: dashboards.length,
      orders: orders.length,
      promotionalSlots: promotions.length,
      releases: dashboards.reduce((s, d2) => s + (d2.data?.releases?.length || 0), 0)
    },
    storageProvider: getStorageProviderName(c.env),
    emailQueue
  });
});
superAdminRoutes.get("/api/super-admin/infrastructure/backup", requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  const sql = c.get("sql");
  const [users, dashboards, orders, statements, payouts, promotions, settings] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql),
    dbGetVerifiedRoyaltyStatements(sql),
    dbGetPayoutRequests(sql),
    dbListPromotions(sql),
    dbGetPlatformSettings(sql)
  ]);
  const safeSettings = { ...settings };
  delete safeSettings.adminTotpPinHash;
  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail: admin.email,
    actorRole: "SUPER_ADMIN",
    action: "BACKUP_SNAPSHOT_EXPORTED",
    entityType: "infrastructure",
    entityId: "neon_backup",
    details: `Super Admin exported JSON platform snapshot (${users.length} users, ${orders.length} orders).`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  const payload = {
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    exportedBy: admin.email,
    users: users.map(sanitizeUserForClient),
    dashboards,
    orders,
    statements,
    payouts,
    promotions,
    settings: safeSettings
  };
  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="rudraatma_backup_${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.json"`,
      "Cache-Control": "no-store"
    }
  });
});

// src/index.ts
var UNCONFIGURED_SQL_DRIVER = {
  async query() {
    throw new Error("Neon PostgreSQL DATABASE_URL is not configured.");
  }
};
function createApp(options = {}) {
  const app = new Hono3();
  app.use("*", corsAndSecurityHeaders);
  app.use("*", async (c, next) => {
    const startedAt = Date.now();
    c.set("fetcher", options.fetchImpl || fetch);
    const method = c.req.method.toUpperCase();
    const contentType = (c.req.header("content-type") || "").toLowerCase();
    if ((method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE") && contentType.includes("application/json")) {
      try {
        const rawText = await c.req.raw.clone().text();
        if (rawText.trim().length > 0) {
          JSON.parse(rawText);
        }
      } catch {
        return c.json({ error: "Invalid JSON request body." }, 400);
      }
    }
    await next();
    if (c.env?.NODE_ENV !== "test") {
      console.log(`[rudraatma-api] ${method} ${c.req.path} -> ${c.res.status} (${Date.now() - startedAt}ms)`);
    }
  });
  const attachSqlMiddleware = /* @__PURE__ */ __name(async (c, next) => {
    if (options.sqlDriverFactory) {
      c.set("sql", options.sqlDriverFactory(c.env));
      await next();
      return;
    }
    if (resolveDatabaseUrl(c.env)) {
      c.set("sql", createNeonSqlDriver(c.env));
      await next();
      return;
    }
    if (c.req.path === "/health" || c.req.path === "/api/health" || c.req.path === "/api/razorpay/config") {
      c.set("sql", UNCONFIGURED_SQL_DRIVER);
      await next();
      return;
    }
    return c.json(
      {
        error: "Database service unavailable.",
        dataUnavailable: true
      },
      503
    );
  }, "attachSqlMiddleware");
  app.use("/health", attachSqlMiddleware);
  app.use("/api/*", attachSqlMiddleware);
  app.get(
    "/",
    (c) => c.json({
      status: "ok",
      service: "rudraatma-api",
      runtime: "cloudflare-workers"
    })
  );
  app.route("/", healthRoutes);
  app.route("/", authRoutes);
  app.route("/", notificationRoutes);
  app.route("/", paymentRoutes);
  app.route("/", dashboardRoutes);
  app.route("/", integrationRoutes);
  app.route("/", adminRoutes);
  app.route("/", aiRoutes);
  app.route("/", superAdminRoutes);
  app.notFound((c) => c.json({ error: "API endpoint not found.", path: c.req.path }, 404));
  app.onError((err, c) => {
    const safeMsg = err instanceof Error ? err.message : "Internal server error.";
    console.error(`[rudraatma-api] Unhandled error on ${c.req.method} ${c.req.path}:`, safeMsg);
    const isProd = c.env?.NODE_ENV === "production";
    return c.json(
      {
        error: isProd ? "Internal server error." : safeMsg
      },
      500
    );
  });
  return app;
}
__name(createApp, "createApp");
var defaultApp = createApp();
var index_default = {
  fetch(request, env, ctx) {
    return defaultApp.fetch(request, env, ctx);
  }
};
export {
  createApp,
  index_default as default
};
/*! Bundled license information:

@neondatabase/serverless/index.mjs:
  (*! Bundled license information:
  
  ieee754/index.js:
    (*! ieee754. BSD-3-Clause License. Feross Aboukhadijeh <https://feross.org/opensource> *)
  
  buffer/index.js:
    (*!
     * The buffer module from node.js, for the browser.
     *
     * @author   Feross Aboukhadijeh <https://feross.org>
     * @license  MIT
     *)
  *)
*/
//# sourceMappingURL=index.js.map
