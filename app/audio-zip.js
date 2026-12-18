/* Local ZIP audio import. No files are written or uploaded here. */
(function (root) {
  'use strict';
  var MB = 1024 * 1024;
  var MAX_ARCHIVE = 50 * MB;
  var MAX_ENTRY = 25 * MB;
  var MAX_TOTAL = 100 * MB;
  var MAX_RECORDS = 500;
  var SUFFIX = /\.(mp3|m4a|wav|ogg|webm)$/i;
  var TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', webm: 'audio/webm' };
  function issue(code) { var err = new Error(code); err.code = code; return err; }
  function studentName(filename) {
    var stem = String(filename || '').split(/[\\/]/).pop().replace(SUFFIX, '').normalize('NFC').trim();
    if (!stem || !/\p{L}/u.test(stem) || /\p{N}/u.test(stem) || !/^[\p{L}\p{M}'’\s_\-‐‑]+$/u.test(stem)) return '';
    stem = stem.replace(/[_\-‐‑]+/g, ' ').replace(/([\p{Ll}\p{M}])(\p{Lu})/gu, '$1 $2')
      .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2').replace(/\s+/g, ' ').trim();
    if (!stem || !/\p{L}/u.test(stem) || /^(?:(?:audio|clip|rec|recording|record|voice|track|untitled|student|test|sample|new|file|ऑडियो|रिकॉर्डिंग)\s*)+$/iu.test(stem)) return '';
    if (stem === stem.toLowerCase()) stem = stem.replace(/(^| )(\p{Ll})/gu, function (_, separator, first) { return separator + first.toUpperCase(); });
    return stem.length <= 80 ? stem : '';
  }
  var crcTable = Uint32Array.from({ length: 256 }, function (_, i) {
    for (var k = 0; k < 8; k++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
    return i >>> 0;
  });
  function crc32(bytes) {
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }
  async function inflate(blob, size) {
    var stream;
    try { stream = new DecompressionStream('deflate-raw'); }
    catch (_) { throw issue('compressionUnavailable'); }
    var reader = blob.stream().pipeThrough(stream).getReader();
    var result = new Uint8Array(size), offset = 0;
    try {
      while (true) {
        var next = await reader.read();
        if (next.done) break;
        if (next.value.length + offset > size) throw issue('badZip');
        result.set(next.value, offset);
        offset += next.value.length;
      }
      if (offset !== size) throw issue('badZip');
    } catch (err) {
      try { await reader.cancel(); } catch (_) {}
      throw err;
    } finally { reader.releaseLock(); }
    return result;
  }
  async function read(file, slots) {
    if (file.size > MAX_ARCHIVE) throw issue('zipTooBig');
    if (file.size < 22) throw issue('badZip');
    var bytes = new Uint8Array(await file.arrayBuffer());
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var u16 = function (i) { return d.getUint16(i, true); };
    var u32 = function (i) { return d.getUint32(i, true); };
    var e = bytes.length - 22;
    var endLimit = Math.max(0, e - 65535);
    for (; e >= endLimit; e--) {
      if (u32(e) === 0x06054b50 && e + 22 + u16(e + 20) === bytes.length) break;
    }
    if (e < endLimit) throw issue('badZip');
    var count = u16(e + 10), dirSize = u32(e + 12), dirOffset = u32(e + 16);
    if (u16(e + 4) || u16(e + 6) || u16(e + 8) !== count || count === 65535 || dirSize === 0xffffffff || dirOffset === 0xffffffff) throw issue('zipVariant');
    if (count > MAX_RECORDS) throw issue('zipEntries');
    var end = dirOffset + dirSize;
    if (end !== e) throw issue('badZip');
    var cursor = dirOffset, total = 0;
    var decoder = new TextDecoder('utf-8', { fatal: true });
    var items = [], skipped = 0, failed = 0, overflow = 0, needsDeflate = 0;
    for (var i = 0; i < count; i++) {
      if (cursor + 46 > end || u32(cursor) !== 0x02014b50) throw issue('badZip');
      var flags = u16(cursor + 8), method = u16(cursor + 10), hash = u32(cursor + 16), length = u32(cursor + 20), size = u32(cursor + 24);
      var filenameSize = u16(cursor + 28), next = cursor + 46 + filenameSize + u16(cursor + 30) + u16(cursor + 32);
      var disk = u16(cursor + 34), attrs = u32(cursor + 38), local = u32(cursor + 42);
      if (next > end) throw issue('badZip');
      var rawName = bytes.subarray(cursor + 46, cursor + 46 + filenameSize);
      cursor = next;
      var filepath;
      try { filepath = decoder.decode(rawName); } catch (_) { skipped++; continue; }
      if (/[\\/]$/.test(filepath) || (attrs & 16)) continue;
      var pieces = filepath.split(/[\\/]/);
      var name = pieces[pieces.length - 1];
      var ext = name.match(SUFFIX);
      if (!ext || /^\./.test(name) || pieces.indexOf('__MACOSX') >= 0 || pieces.indexOf('..') >= 0 || !pieces[0] || /[\u0000-\u001f\u007f]/.test(name)
        || ((attrs >>> 16) & 0xf000) === 0xa000) { skipped++; continue; }
      if (items.length >= slots || total + size > MAX_TOTAL) { overflow++; continue; }
      if (flags & 1 || disk || [0, 8].indexOf(method) < 0 || !size || size > MAX_ENTRY || !length || (method === 0 && size !== length) || local + 30 > dirOffset) { failed++; continue; }
      if (u32(local) !== 0x04034b50 || u16(local + 8) !== method || u16(local + 6) !== flags || u16(local + 26) !== filenameSize) { failed++; continue; }
      var begin = local + 30 + filenameSize + u16(local + 28);
      if (begin + length > dirOffset || rawName.some(function (value, j) { return bytes[local + 30 + j] !== value; })) { failed++; continue; }
      try {
        var payload = file.slice(begin, begin + length);
        var data = method === 0 ? new Uint8Array(await payload.arrayBuffer()) : await inflate(payload, size);
        if (data.length !== size || hash !== crc32(data)) { failed++; continue; }
        items.push({ file: new File([data], name, { type: TYPES[ext[1].toLowerCase()] }), student: studentName(name) });
        total += size;
      } catch (err) {
        if (err.code === 'compressionUnavailable') needsDeflate++;
        else failed++;
      }
    }
    if (cursor !== end) throw issue('badZip');
    return { items: items, skipped: skipped, failed: failed, overflow: overflow, needsDeflate: needsDeflate };
  }
  root.PBAudioZip = { read: read, studentName: studentName };
})(typeof window !== 'undefined' ? window : globalThis);
