//  json2.js
//  2023-05-10
//  Public Domain.
//  NO WARRANTY EXPRESSED OR IMPLIED. USE AT YOUR OWN RISK.

//  USE YOUR OWN COPY. IT IS EXTREMELY UNWISE TO LOAD CODE FROM SERVERS YOU DO
//  NOT CONTROL.

//  This file creates a global JSON object containing two methods: stringify
//  and parse. This file provides the ES5 JSON capability to ES3 systems.
//  If a project might run on IE8 or earlier, then this file should be included.
//  This file does nothing on ES5 systems.

//      JSON.stringify(value, replacer, space)
//          value       any JavaScript value, usually an object or array.
//          replacer    an optional parameter that determines how object
//                      values are stringified for objects. It can be a
//                      function or an array of strings.
//          space       an optional parameter that specifies the indentation
//                      of nested structures. If it is omitted, the text will
//                      be packed without extra whitespace. If it is a number,
//                      it will specify the number of spaces to indent at each
//                      level. If it is a string (such as "\t" or "&nbsp;"),
//                      it contains the characters used to indent at each level.
//          This method produces a JSON text from a JavaScript value.
//          When an object value is found, if the object contains a toJSON
//          method, its toJSON method will be called and the result will be
//          stringified. A toJSON method does not serialize: it returns the
//          value represented by the name/value pair that should be serialized,
//          or undefined if nothing should be serialized. The toJSON method
//          will be passed the key associated with the value, and this will be
//          bound to the value.

//          For example, this would serialize Dates as ISO strings.

//              Date.prototype.toJSON = function (key) {
//                  function f(n) {
//                      // Format integers to have at least two digits.
//                      return (n < 10)
//                          ? "0" + n
//                          : n;
//                  }
//                  return this.getUTCFullYear()   + "-" +
//                       f(this.getUTCMonth() + 1) + "-" +
//                       f(this.getUTCDate())      + "T" +
//                       f(this.getUTCHours())     + ":" +
//                       f(this.getUTCMinutes())   + ":" +
//                       f(this.getUTCSeconds())   + "Z";
//              };

//          You can provide an optional replacer method. It will be passed the
//          key and value of each member, with this bound to the containing
//          object. The value that is returned from your method will be
//          serialized. If your method returns undefined, then the member will
//          be excluded from the serialization.

//          If the replacer parameter is an array of strings, then it will be
//          used to select the members to be serialized. It filters the results
//          such that only members with keys listed in the replacer array are
//          stringified.

//          Values that do not have JSON representations, such as undefined or
//          functions, will not be serialized. Such values in objects will be
//          dropped; in arrays they will be replaced with null. You can use
//          a replacer function to replace those with JSON values.

//          JSON.stringify(undefined) returns undefined.

//          The optional space parameter produces a stringification of the
//          value that is filled with line breaks and indentation to make it
//          easier to read.

//          If the space parameter is a non-empty string, then that string will
//          be used for indentation. If the space parameter is a number, then
//          the indentation will be that many spaces.

//          Example:

//          text = JSON.stringify(["e", {pluribus: "unum"}]);
//          // text is '["e",{"pluribus":"unum"}]'

//          text = JSON.stringify(["e", {pluribus: "unum"}], null, "\t");
//          // text is '[\n\t"e",\n\t{\n\t\t"pluribus": "unum"\n\t}\n]'

//          text = JSON.stringify([new Date()], function (key, value) {
//              return this[key] instanceof Date
//                  ? "Date(" + this[key] + ")"
//                  : value;
//          });
//          // text is '["Date(---current time---)"]'

//      JSON.parse(text, reviver)
//          This method parses a JSON text to produce an object or array.
//          It can throw a SyntaxError exception.

//          The optional reviver parameter is a function that can filter and
//          transform the results. It receives each of the keys and values,
//          and its return value is used instead of the original value.
//          If it returns what it received, then the structure is not modified.
//          If it returns undefined then the member is deleted.

//          Example:

//          // Parse the text. Values that look like ISO date strings will
//          // be converted to Date objects.

//          myData = JSON.parse(text, function (key, value) {
//              var a;
//              if (typeof value === "string") {
//                  a =
//   /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d*)?)Z$/.exec(value);
//                  if (a) {
//                      return new Date(Date.UTC(
//                         +a[1], +a[2] - 1, +a[3], +a[4], +a[5], +a[6]
//                      ));
//                  }
//                  return value;
//              }
//          });

//          myData = JSON.parse(
//              "[\"Date(09/09/2001)\"]",
//              function (key, value) {
//                  var d;
//                  if (
//                      typeof value === "string"
//                      && value.slice(0, 5) === "Date("
//                      && value.slice(-1) === ")"
//                  ) {
//                      d = new Date(value.slice(5, -1));
//                      if (d) {
//                          return d;
//                      }
//                  }
//                  return value;
//              }
//          );

//  This is a reference implementation. You are free to copy, modify, or
//  redistribute.

/*jslint
    eval, for, this
*/

/*property
    JSON, apply, call, charCodeAt, getUTCDate, getUTCFullYear, getUTCHours,
    getUTCMinutes, getUTCMonth, getUTCSeconds, hasOwnProperty, join,
    lastIndex, length, parse, prototype, push, replace, slice, stringify,
    test, toJSON, toString, valueOf
*/


// Create a JSON object only if one does not already exist. We create the
// methods in a closure to avoid creating global variables.

if (typeof JSON !== "object") {
    JSON = {};
}

(function () {
    "use strict";

    var rx_one = /^[\],:{}\s]*$/;
    var rx_two = /\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g;
    var rx_three = /"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g;
    var rx_four = /(?:^|:|,)(?:\s*\[)+/g;
    var rx_escapable = /[\\"\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;
    var rx_dangerous = /[\u0000\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;

    function f(n) {
        // Format integers to have at least two digits.
        return (n < 10)
            ? "0" + n
            : n;
    }

    function this_value() {
        return this.valueOf();
    }

    if (typeof Date.prototype.toJSON !== "function") {

        Date.prototype.toJSON = function () {

            return isFinite(this.valueOf())
                ? (
                    this.getUTCFullYear()
                    + "-"
                    + f(this.getUTCMonth() + 1)
                    + "-"
                    + f(this.getUTCDate())
                    + "T"
                    + f(this.getUTCHours())
                    + ":"
                    + f(this.getUTCMinutes())
                    + ":"
                    + f(this.getUTCSeconds())
                    + "Z"
                )
                : null;
        };

        Boolean.prototype.toJSON = this_value;
        Number.prototype.toJSON = this_value;
        String.prototype.toJSON = this_value;
    }

    var gap;
    var indent;
    var meta;
    var rep;


    function quote(string) {

// If the string contains no control characters, no quote characters, and no
// backslash characters, then we can safely slap some quotes around it.
// Otherwise we must also replace the offending characters with safe escape
// sequences.

        rx_escapable.lastIndex = 0;
        return rx_escapable.test(string)
            ? "\"" + string.replace(rx_escapable, function (a) {
                var c = meta[a];
                return typeof c === "string"
                    ? c
                    : "\\u" + ("0000" + a.charCodeAt(0).toString(16)).slice(-4);
            }) + "\""
            : "\"" + string + "\"";
    }


    function str(key, holder) {

// Produce a string from holder[key].

        var i;          // The loop counter.
        var k;          // The member key.
        var v;          // The member value.
        var length;
        var mind = gap;
        var partial;
        var value = holder[key];

// If the value has a toJSON method, call it to obtain a replacement value.

        if (
            value
            && typeof value === "object"
            && typeof value.toJSON === "function"
        ) {
            value = value.toJSON(key);
        }

// If we were called with a replacer function, then call the replacer to
// obtain a replacement value.

        if (typeof rep === "function") {
            value = rep.call(holder, key, value);
        }

// What happens next depends on the value's type.

        switch (typeof value) {
        case "string":
            return quote(value);

        case "number":

// JSON numbers must be finite. Encode non-finite numbers as null.

            return (isFinite(value))
                ? String(value)
                : "null";

        case "boolean":
        case "null":

// If the value is a boolean or null, convert it to a string. Note:
// typeof null does not produce "null". The case is included here in
// the remote chance that this gets fixed someday.

            return String(value);

// If the type is "object", we might be dealing with an object or an array or
// null.

        case "object":

// Due to a specification blunder in ECMAScript, typeof null is "object",
// so watch out for that case.

            if (!value) {
                return "null";
            }

// Make an array to hold the partial results of stringifying this object value.

            gap += indent;
            partial = [];

// Is the value an array?

            if (Object.prototype.toString.apply(value) === "[object Array]") {

// The value is an array. Stringify every element. Use null as a placeholder
// for non-JSON values.

                length = value.length;
                for (i = 0; i < length; i += 1) {
                    partial[i] = str(i, value) || "null";
                }

// Join all of the elements together, separated with commas, and wrap them in
// brackets.

                v = partial.length === 0
                    ? "[]"
                    : gap
                        ? (
                            "[\n"
                            + gap
                            + partial.join(",\n" + gap)
                            + "\n"
                            + mind
                            + "]"
                        )
                        : "[" + partial.join(",") + "]";
                gap = mind;
                return v;
            }

// If the replacer is an array, use it to select the members to be stringified.

            if (rep && typeof rep === "object") {
                length = rep.length;
                for (i = 0; i < length; i += 1) {
                    if (typeof rep[i] === "string") {
                        k = rep[i];
                        v = str(k, value);
                        if (v) {
                            partial.push(quote(k) + (
                                (gap)
                                    ? ": "
                                    : ":"
                            ) + v);
                        }
                    }
                }
            } else {

// Otherwise, iterate through all of the keys in the object.

                for (k in value) {
                    if (Object.prototype.hasOwnProperty.call(value, k)) {
                        v = str(k, value);
                        if (v) {
                            partial.push(quote(k) + (
                                (gap)
                                    ? ": "
                                    : ":"
                            ) + v);
                        }
                    }
                }
            }

// Join all of the member texts together, separated with commas,
// and wrap them in braces.

            v = partial.length === 0
                ? "{}"
                : gap
                    ? "{\n" + gap + partial.join(",\n" + gap) + "\n" + mind + "}"
                    : "{" + partial.join(",") + "}";
            gap = mind;
            return v;
        }
    }

// If the JSON object does not yet have a stringify method, give it one.

    if (typeof JSON.stringify !== "function") {
        meta = {    // table of character substitutions
            "\b": "\\b",
            "\t": "\\t",
            "\n": "\\n",
            "\f": "\\f",
            "\r": "\\r",
            "\"": "\\\"",
            "\\": "\\\\"
        };
        JSON.stringify = function (value, replacer, space) {

// The stringify method takes a value and an optional replacer, and an optional
// space parameter, and returns a JSON text. The replacer can be a function
// that can replace values, or an array of strings that will select the keys.
// A default replacer method can be provided. Use of the space parameter can
// produce text that is more easily readable.

            var i;
            gap = "";
            indent = "";

// If the space parameter is a number, make an indent string containing that
// many spaces.

            if (typeof space === "number") {
                for (i = 0; i < space; i += 1) {
                    indent += " ";
                }

// If the space parameter is a string, it will be used as the indent string.

            } else if (typeof space === "string") {
                indent = space;
            }

// If there is a replacer, it must be a function or an array.
// Otherwise, throw an error.

            rep = replacer;
            if (replacer && typeof replacer !== "function" && (
                typeof replacer !== "object"
                || typeof replacer.length !== "number"
            )) {
                throw new Error("JSON.stringify");
            }

// Make a fake root object containing our value under the key of "".
// Return the result of stringifying the value.

            return str("", {"": value});
        };
    }


// If the JSON object does not yet have a parse method, give it one.

    if (typeof JSON.parse !== "function") {
        JSON.parse = function (text, reviver) {

// The parse method takes a text and an optional reviver function, and returns
// a JavaScript value if the text is a valid JSON text.

            var j;

            function walk(holder, key) {

// The walk method is used to recursively walk the resulting structure so
// that modifications can be made.

                var k;
                var v;
                var value = holder[key];
                if (value && typeof value === "object") {
                    for (k in value) {
                        if (Object.prototype.hasOwnProperty.call(value, k)) {
                            v = walk(value, k);
                            if (v !== undefined) {
                                value[k] = v;
                            } else {
                                delete value[k];
                            }
                        }
                    }
                }
                return reviver.call(holder, key, value);
            }


// Parsing happens in four stages. In the first stage, we replace certain
// Unicode characters with escape sequences. JavaScript handles many characters
// incorrectly, either silently deleting them, or treating them as line endings.

            text = String(text);
            rx_dangerous.lastIndex = 0;
            if (rx_dangerous.test(text)) {
                text = text.replace(rx_dangerous, function (a) {
                    return (
                        "\\u"
                        + ("0000" + a.charCodeAt(0).toString(16)).slice(-4)
                    );
                });
            }

// In the second stage, we run the text against regular expressions that look
// for non-JSON patterns. We are especially concerned with "()" and "new"
// because they can cause invocation, and "=" because it can cause mutation.
// But just to be safe, we want to reject all unexpected forms.

// We split the second stage into 4 regexp operations in order to work around
// crippling inefficiencies in IE's and Safari's regexp engines. First we
// replace the JSON backslash pairs with "@" (a non-JSON character). Second, we
// replace all simple value tokens with "]" characters. Third, we delete all
// open brackets that follow a colon or comma or that begin the text. Finally,
// we look to see that the remaining characters are only whitespace or "]" or
// "," or ":" or "{" or "}". If that is so, then the text is safe for eval.

            if (
                rx_one.test(
                    text
                        .replace(rx_two, "@")
                        .replace(rx_three, "]")
                        .replace(rx_four, "")
                )
            ) {

// In the third stage we use the eval function to compile the text into a
// JavaScript structure. The "{" operator is subject to a syntactic ambiguity
// in JavaScript: it can begin a block or an object literal. We wrap the text
// in parens to eliminate the ambiguity.

                j = eval("(" + text + ")");

// In the optional fourth stage, we recursively walk the new structure, passing
// each name/value pair to a reviver function for possible transformation.

                return (typeof reviver === "function")
                    ? walk({"": j}, "")
                    : j;
            }

// If the text is not JSON parseable, then a SyntaxError is thrown.

            throw new SyntaxError("JSON.parse");
        };
    }
}());


// ==== raster2vec host (R1) ====
// Runs in Illustrator's ExtendScript (ES3) engine. Coordinates are document coordinates, y-up.
// Every public r2v_* function returns a JSON string: {ok:true,...} or {ok:false,code,msg}.

function _ok(o){ o = o || {}; o.ok = true; return JSON.stringify(o); }
function _err(code, msg){ return JSON.stringify({ok:false, code:code, msg:String(msg)}); }
function _guard(fn){
  try{
    if (app.documents.length < 1) return _err('NO_DOC', 'Open a document first.');
    app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
    return fn(app.activeDocument);
  }catch(e){
    if (e && e.r2vCode) return _err(e.r2vCode, e.message);
    return _err('HOST', (e && e.message ? e.message : e) + (e && e.line ? ' (line ' + e.line + ')' : ''));
  }
}
function _fail(code, msg){ var e = new Error(msg); e.r2vCode = code; throw e; }
function _bg(item){ var g = item.geometricBounds; return [g[0], g[1], g[2], g[3]]; }
function _isRaster(it){ return it.typename === 'PlacedItem' || it.typename === 'RasterItem'; }

// getPageItemFromUuid wraps placed, raster and compound items as a GroupItem without
// .file/.matrix/.pathItems on 28.5, so those are looked up in their own collections.
function _byUuid(doc, uuid){
  if (uuid === null || uuid === undefined || uuid === '') return null;
  var u = String(uuid), it = null;
  try{ it = doc.getPageItemFromUuid(u); }catch(_){ return null; }
  if (!it) return null;
  if (it.typename !== 'GroupItem') return it;
  // only a real group can answer .clipped; searching for one took seconds in documents with many compound paths
  try{ if (it.clipped === true || it.clipped === false) return it; }catch(_){}
  var cols = [doc.placedItems, doc.rasterItems, doc.compoundPathItems];
  for (var c = 0; c < cols.length; c++){
    for (var i = 0; i < cols[c].length; i++){
      if (String(cols[c][i].uuid) === u) return cols[c][i];
    }
  }
  return it;
}

// uuids change when a document is reopened, so a result remembers its image and shapes
// by a tag in each item's note, appended after any note the user wrote.
function _tagOf(item){
  var m = /(^|\n)r2vid:(\w+)/.exec(item.note || '');
  return m ? m[2] : null;
}
function _ensureTag(item){
  var t = _tagOf(item);
  if (t) return t;
  t = new Date().getTime().toString(36) + Math.round(Math.random() * 1e6).toString(36);
  item.note = (item.note ? item.note + '\n' : '') + 'r2vid:' + t;
  return t;
}
function _topOf(raster){
  var p = raster.parent;
  return (p.typename === 'GroupItem' && p.clipped) ? p : raster;
}
function _imageByTag(doc, tag){
  var cols = [doc.placedItems, doc.rasterItems];
  for (var c = 0; c < cols.length; c++){
    for (var i = 0; i < cols[c].length; i++){
      var it = cols[c][i], top = _topOf(it);
      if (_tagOf(it) === tag || _tagOf(top) === tag) return top;
    }
  }
  return null;
}
function _artByTag(doc, tag){
  for (var i = 0; i < doc.pageItems.length; i++){
    if (_tagOf(doc.pageItems[i]) === tag) return doc.pageItems[i];
  }
  return null;
}
// The stored uuid is only a shortcut: after a reopen it may name a different item.
function _byRef(doc, uuid, tag, finder){
  var it = _byUuid(doc, uuid);
  if (it && (!tag || _tagOf(it) === tag)) return it;
  return tag ? finder(doc, tag) : null;
}
function _sourceByTag(doc, tag){ return _imageByTag(doc, tag) || _artByTag(doc, tag); }
function _resultImage(doc, note){ return _byRef(doc, note.imageUuid, note.imageTag, _sourceByTag); }
function _resultArt(doc, note){
  var out = [], uuids = note.artUuids || [], tags = note.artTags || [];
  for (var i = 0; i < uuids.length; i++){
    var it = _byRef(doc, uuids[i], tags[i], _artByTag);
    if (it) out.push(it);
  }
  return out;
}

function _layerBlocked(layer){
  for (var l = layer; l && l.typename === 'Layer'; l = l.parent){
    if (l.locked || !l.visible) return true;
  }
  return false;
}

// ---- selection ----

function _rasterIn(item){
  if (_isRaster(item)) return item;
  if (item.typename === 'GroupItem' && item.clipped){
    var found = null;
    for (var i = 0; i < item.pageItems.length; i++){
      if (_isRaster(item.pageItems[i])){
        if (found) return null;
        found = item.pageItems[i];
      }
    }
    return found;
  }
  return null;
}

// Clip groups report the bounds of their hidden content, not of what shows.
function _itemBounds(item){
  if (item.typename === 'GroupItem' && item.clipped){
    for (var i = 0; i < item.pathItems.length; i++){
      if (item.pathItems[i].clipping) return _bg(item.pathItems[i]);
    }
    for (var c = 0; c < item.compoundPathItems.length; c++){
      var cp = item.compoundPathItems[c];
      if (cp.pathItems.length && cp.pathItems[0].clipping) return _bg(cp);
    }
  }
  return _bg(item);
}

function _unionBounds(items){
  var b = _itemBounds(items[0]);
  for (var i = 1; i < items.length; i++){
    var c = _itemBounds(items[i]);
    b = [Math.min(b[0], c[0]), Math.max(b[1], c[1]), Math.max(b[2], c[2]), Math.min(b[3], c[3])];
  }
  return b;
}

function _shapeLabel(items){
  if (items.length > 1) return items.length + ' objects';
  var it = items[0];
  if (it.typename === 'TextFrame') return 'text';
  if (it.typename === 'GroupItem') return 'group';
  return 'shape';
}

// Letters or shapes standing in for an image. Several selected objects count as one source,
// and their uuids travel together until Generate groups them.
function _shapesInfo(items){
  var ids = [], stamp = [];
  for (var i = 0; i < items.length; i++){
    ids.push(String(items[i].uuid));
    if (items[i].typename === 'TextFrame') stamp.push(items[i].contents);
  }
  var b = _unionBounds(items);
  stamp.push(b.join(','));
  return {
    uuid: ids.join(','), kind: 'shapes', isShapes: true, label: _shapeLabel(items), clipped: false,
    bounds: b, matrix: [1, 0, 0, 1, 0, 0], file: null, embedded: true, fileModified: stamp.join('|'),
    layerLocked: _layerBlocked(items[0].layer), hidden: !!items[0].hidden
  };
}

function _imageInfo(top){
  if (!_rasterIn(top) && !_isRaster(top)) return _shapesInfo([top]);
  var raster = _rasterIn(top) || top;
  var m = raster.matrix, info = {
    uuid: String(top.uuid), kind: raster.typename, clipped: top !== raster,
    bounds: _itemBounds(top),
    matrix: [m.mValueA, m.mValueB, m.mValueC, m.mValueD, m.mValueTX, m.mValueTY],
    file: null, embedded: raster.typename === 'RasterItem', fileModified: null,
    layerLocked: _layerBlocked(top.layer), hidden: !!top.hidden
  };
  try{
    var f = raster.file;
    if (f && f.exists){
      info.file = f.fsName.replace(/\\/g, '/');
      info.fileModified = f.modified ? f.modified.getTime() : null;
    }
  }catch(_){}
  return info;
}

function _resultNote(item){
  try{
    if (item.typename === 'GroupItem' && item.note && item.note.indexOf('r2v:') === 0){
      return JSON.parse(item.note.substring(4));
    }
  }catch(_){}
  return null;
}

function r2v_analyzeSelection(){
  return _guard(function(doc){
    var sel = doc.selection, out = {
      mode: 'fresh',
      doc: { id: doc.fullName ? String(doc.fullName) : doc.name, colorSpace: doc.documentColorSpace === DocumentColorSpace.CMYK ? 'CMYK' : 'RGB' },
      image: null, art: [], warnings: []
    };
    if (sel && sel.typename === 'TextRange') return _err('NO_IMAGE', 'Text is being edited. Select it with the Selection tool (V) instead.');
    if (!sel || !sel.length) return _err('NO_IMAGE', 'Select an image, letters or shapes first.');
    if (sel.length > 2000) return _err('TOO_MANY', 'Too many objects are selected (' + sel.length + '; the most is 2,000). Select fewer, or group your shapes first.');

    if (sel.length === 1 && sel[0].typename === 'GroupItem'){
      var last = $.global.R2V_LAST_RESULT, stamp = doc.name + '|' + sel[0].uuid + '|' + sel[0].note;
      if (last && last.stamp === stamp) return last.answer;
      var note = _resultNote(sel[0]);
      if (note){
        var img = _resultImage(doc, note);
        if (!img) return _err('IMAGE_GONE', 'The source image of this result was deleted. Select a new image and Generate.');
        out.mode = 'result';
        out.resultUuid = String(sel[0].uuid);
        out.module = note.module;
        out.settings = note.settings;
        out.srcState = note.srcState || null;
        out.image = _imageInfo(img);
        var kept = _resultArt(doc, note);
        for (var a = 0; a < kept.length; a++) out.art.push(_artInfo(kept[a], a));
        // finding the image and shapes can mean searching the whole document; polling mustn't repeat it
        var answer = _ok(out);
        $.global.R2V_LAST_RESULT = { stamp: stamp, answer: answer };
        return answer;
      }
    }

    var rasters = [];
    for (var i = 0; i < sel.length; i++){
      if (_rasterIn(sel[i])) rasters.push(sel[i]);
      else out.art.push(_artInfo(sel[i], sel.length - 1 - i));
    }
    if (!rasters.length){
      var shapes = [];
      for (var si = 0; si < sel.length; si++) shapes.push(sel[si]);
      out.art = [];
      out.image = _shapesInfo(shapes);
      return _ok(out);
    }
    // Small pictures next to a much larger one are ramp variants or spot shapes, not the source.
    var big = 0, bigArea = -1, nextArea = -1;
    for (var ri = 0; ri < rasters.length; ri++){
      var rb = _itemBounds(rasters[ri]), area = (rb[2] - rb[0]) * (rb[1] - rb[3]);
      if (area > bigArea){ nextArea = bigArea; bigArea = area; big = ri; }
      else if (area > nextArea) nextArea = area;
    }
    if (rasters.length > 1 && bigArea < nextArea * 4) return _err('MULTI_IMAGE', 'Select one main image: ' + rasters.length + ' images of similar size are selected.');
    for (var rv = 0; rv < rasters.length; rv++){
      if (rv !== big) out.art.push(_artInfo(rasters[rv], rv));
    }
    out.image = _imageInfo(rasters[big]);
    if (out.image.file === null && !out.image.embedded) out.warnings.push('The linked image file is missing.');
    return _ok(out);
  });
}

function _artInfo(item, z){
  var closed = null, kids = 0;
  if (item.typename === 'PathItem') closed = item.closed;
  if (item.typename === 'GroupItem') kids = item.pageItems.length;
  return { uuid: String(item.uuid), kind: item.typename, bounds: _bg(item), z: z, closed: closed,
           isBlend: item.typename === 'PluginItem', childCount: kids };
}

// ---- raster ----

function r2v_tempPath(ext){
  try{
    var base = Folder.temp.fsName.replace(/\\/g, '/') + '/r2v_' + new Date().getTime() + '_' + Math.round(Math.random() * 1e6);
    return _ok({ path: base + (ext || '') });
  }catch(e){ return _err('HOST', e); }
}

// Reads the image without opening a document: a copy on a temporary layer, with every other
// layer hidden for the moment of the capture. All undone before the script ends, so nothing
// shows on screen. Returns false if it failed, and the scratch document takes over.
function _captureRaster(doc, items, pngPath, maxPx){
  var active = doc.activeLayer, wasSaved = doc.saved, temp = null, hidden = [], done = false;
  var picked = [], sel = doc.selection;
  // hiding a layer deselects what's on it
  if (sel && sel.typename !== 'TextRange') for (var p = 0; p < sel.length; p++) picked.push(sel[p]);
  try{
    var b = _unionBounds(items), longest = Math.max(b[2] - b[0], b[1] - b[3]);
    temp = doc.layers.add();
    temp.name = 'R2V temp';
    // bottom object first, so each new one lands on top and the stacking order holds
    for (var d = items.length - 1; d >= 0; d--){
      var dup = items[d].duplicate(temp, ElementPlacement.PLACEATBEGINNING);
      dup.hidden = false;
    }
    for (var i = 0; i < doc.layers.length; i++){
      var l = doc.layers[i];
      if (l.name !== 'R2V temp' && l.visible){ l.visible = false; hidden.push(l); }
    }
    var opts = new ImageCaptureOptions();
    opts.antiAliasing = true; opts.transparency = true;
    // 72 is the lowest it accepts. Small letters need far more than a photo would: they have no pixels of their own to run out of.
    var most = (_rasterIn(items[0]) || _isRaster(items[0])) ? 600 : 2400;
    opts.resolution = Math.max(72, Math.min(most, 72 * maxPx / longest));
    var f = new File(pngPath);
    doc.imageCapture(f, b, opts);
    done = f.exists;
  }catch(e){
    done = false;
    $.global.R2V_CAPTURE_ERROR = String(e.message || e);
  }
  for (var h = 0; h < hidden.length; h++){ try{ hidden[h].visible = true; }catch(_){} }
  try{ if (temp) temp.remove(); }catch(_){}
  try{ doc.activeLayer = active; }catch(_){}
  for (var q = 0; q < picked.length; q++){ try{ picked[q].selected = true; }catch(_){} }
  try{ doc.saved = wasSaved; }catch(_){}
  return done;
}

// A hidden, locked source on the "R2V Source" layer still duplicates; the copy comes out visible.
function r2v_exportRaster(uuid, pngPath, maxPx){
  return _guard(function(orig){
    var ids = String(uuid).split(','), items = [];
    for (var n = 0; n < ids.length; n++){
      var found = _byUuid(orig, ids[n]);
      if (!found) return _err('IMAGE_GONE', 'The image or shape was not found.');
      items.push(found);
    }
    var top = items[0];
    if (_captureRaster(orig, items, pngPath, maxPx)) return _ok({ png: pngPath, method: 'capture' });
    if (items.length > 1) return _err('HOST', 'The selected shapes could not be read: ' + ($.global.R2V_CAPTURE_ERROR || 'unknown error') + '. Group them and try again.');
    var uil = app.userInteractionLevel, scratch = null;
    app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
    try{
      var b = _itemBounds(top), w = b[2] - b[0], h = b[1] - b[3];
      if (!(w > 0 && h > 0)) return _err('HOST', 'The image has no size.');
      scratch = app.documents.add(DocumentColorSpace.RGB, Math.max(10, w + 20), Math.max(10, h + 20));
      var dup = top.duplicate(scratch, ElementPlacement.PLACEATBEGINNING);
      dup.hidden = false;
      var db = _itemBounds(dup);
      scratch.artboards[0].artboardRect = [db[0], db[1], db[2], db[3]];
      var pct = Math.max(1, Math.min(776, maxPx / Math.max(w, h) * 100));
      var opts = new ExportOptionsPNG24();
      opts.transparency = true; opts.antiAliasing = true; opts.artBoardClipping = true;
      opts.horizontalScale = pct; opts.verticalScale = pct;
      scratch.exportFile(new File(pngPath), ExportType.PNG24, opts);
      return _ok({ png: pngPath, method: 'scratch', captureError: $.global.R2V_CAPTURE_ERROR || null });
    }finally{
      try{ if (scratch) scratch.close(SaveOptions.DONOTSAVECHANGES); }catch(_){}
      app.activeDocument = orig;
      app.userInteractionLevel = uil;
    }
  });
}

// ---- colour ----

function _hex2(n){ n = Math.max(0, Math.min(255, Math.round(n))); var s = n.toString(16); return s.length < 2 ? '0' + s : s; }
function _rgbHex(r, g, b){ return '#' + _hex2(r) + _hex2(g) + _hex2(b); }

function _colorInfo(c){
  if (!c) return null;
  switch (c.typename){
    case 'RGBColor': return { hex: _rgbHex(c.red, c.green, c.blue) };
    case 'CMYKColor':
      var k = 1 - c.black / 100;
      return { hex: _rgbHex(255 * (1 - c.cyan / 100) * k, 255 * (1 - c.magenta / 100) * k, 255 * (1 - c.yellow / 100) * k),
               cmyk: [c.cyan, c.magenta, c.yellow, c.black] };
    case 'GrayColor':
      var v = 255 * (1 - c.gray / 100);
      return { hex: _rgbHex(v, v, v) };
    case 'SpotColor':
      var base = _colorInfo(c.spot.color);
      if (base) base.swatch = c.spot.name;
      return base;
    case 'GradientColor':
      var stops = c.gradient.gradientStops;
      return stops.length ? _colorInfo(stops[0].color) : null;
    default: return null;
  }
}

function r2v_listSwatches(){
  return _guard(function(doc){
    var out = [];
    for (var i = 0; i < doc.swatches.length; i++){
      var sw = doc.swatches[i], c = sw.color, kind = null;
      if (c.typename === 'SpotColor'){
        if (c.spot.colorType === ColorModel.REGISTRATION) continue;
        kind = c.spot.colorType === ColorModel.SPOT ? 'spot' : 'global';
      } else if (c.typename === 'RGBColor' || c.typename === 'CMYKColor' || c.typename === 'GrayColor'){
        kind = 'process';
      }
      if (!kind) continue;
      var info = _colorInfo(c);
      if (info) out.push({ name: sw.name, kind: kind, hex: info.hex, cmyk: info.cmyk || null });
    }
    return _ok({ colorSpace: doc.documentColorSpace === DocumentColorSpace.CMYK ? 'CMYK' : 'RGB', swatches: out });
  });
}

function _makeColor(doc, ink, richBlack){
  if (ink.swatch){
    try{ return doc.swatches.getByName(ink.swatch).color; }catch(_){}
  }
  var hex = ink.hex || '#000000';
  var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
  if (doc.documentColorSpace !== DocumentColorSpace.CMYK){
    var rgb = new RGBColor(); rgb.red = r; rgb.green = g; rgb.blue = b;
    return rgb;
  }
  var cm = new CMYKColor();
  if (ink.cmyk){
    cm.cyan = ink.cmyk[0]; cm.magenta = ink.cmyk[1]; cm.yellow = ink.cmyk[2]; cm.black = ink.cmyk[3];
  } else if (r === 0 && g === 0 && b === 0 && !richBlack){
    cm.cyan = 0; cm.magenta = 0; cm.yellow = 0; cm.black = 100;
  } else {
    var v = app.convertSampleColor(ImageColorSpace.RGB, [r, g, b], ImageColorSpace.CMYK, ColorConvertPurpose.defaultpurpose);
    cm.cyan = v[0]; cm.magenta = v[1]; cm.yellow = v[2]; cm.black = v[3];
  }
  return cm;
}

function _paint(item, color){
  switch (item.typename){
    case 'GroupItem':
      for (var i = 0; i < item.pageItems.length; i++) _paint(item.pageItems[i], color);
      break;
    case 'CompoundPathItem':
      // painting one child paints the whole compound path
      if (item.pathItems.length) _paint(item.pathItems[0], color);
      break;
    case 'PathItem':
      if (item.filled) item.fillColor = color;
      if (item.stroked) item.strokeColor = color;
      break;
  }
}

// ---- reading art ----

function _pathPoints(p){
  var out = [], pp = p.pathPoints;
  for (var i = 0; i < pp.length; i++){
    var q = pp[i];
    out.push([q.anchor[0], q.anchor[1], q.leftDirection[0], q.leftDirection[1], q.rightDirection[0], q.rightDirection[1]]);
  }
  return out;
}

function _flatColour(c){ return !c || c.typename === 'RGBColor' || c.typename === 'CMYKColor' || c.typename === 'GrayColor' || c.typename === 'SpotColor' || c.typename === 'NoColor'; }

function _noteFlat(p, out){
  try{
    if (p.filled && !_flatColour(p.fillColor)) out.flat = false;
    if (p.stroked && !_flatColour(p.strokeColor)) out.flat = false;
    if (p.opacity < 100 || p.blendingMode !== BlendModes.NORMAL) out.flat = false;
  }catch(_){ out.flat = false; }
}

function _readPathInto(p, out){
  if (p.hidden || p.guides || p.clipping) return;
  _noteFlat(p, out);
  var fill = p.filled ? _colorInfo(p.fillColor) : null, stroke = p.stroked ? _colorInfo(p.strokeColor) : null;
  if (p.pathPoints.length < 2) return;
  out.paths.push({ closed: p.closed, fill: fill ? fill.hex : null, stroke: stroke ? stroke.hex : null,
                   sw: p.stroked ? p.strokeWidth : 0, pts: _pathPoints(p) });
  _noteInk(out, fill); _noteInk(out, stroke);
}

function _noteInk(out, info){
  if (info && (info.swatch || info.cmyk)) out.inks[info.hex] = { swatch: info.swatch || null, cmyk: info.cmyk || null };
}

// Walks bottom to top, so paths come out in paint order.
function _readInto(doc, item, out){
  if (item.hidden) return;
  switch (item.typename){
    case 'PathItem': _readPathInto(item, out); break;
    case 'CompoundPathItem':
      var kids = item.pathItems;
      if (!kids.length) break;
      var first = kids[0];
      _noteFlat(first, out);
      var fill = first.filled ? _colorInfo(first.fillColor) : null, stroke = first.stroked ? _colorInfo(first.strokeColor) : null;
      var subs = [];
      for (var i = 0; i < kids.length; i++) if (kids[i].pathPoints.length > 1) subs.push(_pathPoints(kids[i]));
      if (subs.length){
        out.paths.push({ compound: true, closed: true, fill: fill ? fill.hex : null, stroke: stroke ? stroke.hex : null,
                         sw: first.stroked ? first.strokeWidth : 0, subpaths: subs });
        _noteInk(out, fill); _noteInk(out, stroke);
      }
      break;
    case 'GroupItem':
      for (var g = item.pageItems.length - 1; g >= 0; g--) _readInto(doc, item.pageItems[g], out);
      break;
    case 'SymbolItem':
      // the copy expands inside its own temporary group, so nothing else can get caught up in it
      var holder = item.layer.groupItems.add();
      try{
        var dupS = item.duplicate(holder, ElementPlacement.PLACEATBEGINNING);
        dupS.breakLink();
        for (var hk = holder.pageItems.length - 1; hk >= 0; hk--) _readInto(doc, holder.pageItems[hk], out);
      }finally{ try{ holder.remove(); }catch(_){} }
      break;
    case 'TextFrame':
      var dupT = item.duplicate();
      var outlined = null;
      try{ outlined = dupT.createOutline(); _readInto(doc, outlined, out); }
      finally{ try{ (outlined || dupT).remove(); }catch(_){} }
      break;
    case 'PluginItem':
      _readBlend(doc, item, out);
      break;
    default:
      out.flat = false;   // a picture or anything else that isn't made of paths
  }
}

// breakLink leaves the expanded art in place of the duplicate as the newest sibling.
function _readExpanded(doc, source, dup, out){
  var parent = source.parent, top = parent.pageItems[0];
  try{ if (top.typename !== 'SymbolItem') _readInto(doc, top, out); }
  finally{ try{ top.remove(); }catch(_){} }
}

function _readBlend(doc, blend, out){
  var keep = [], s = doc.selection, i;
  for (i = 0; i < s.length; i++) keep.push(s[i]);
  var dup = blend.duplicate(), expanded = null;
  try{
    doc.selection = null;
    dup.selected = true;
    app.executeMenuCommand('Path Blend Expand');
    if (doc.selection.length) expanded = doc.selection[0];
    if (expanded) _readInto(doc, expanded, out);
    out.isBlend = true;
  }finally{
    try{ (expanded || dup).remove(); }catch(_){}
    doc.selection = null;
    for (i = 0; i < keep.length; i++){ try{ keep[i].selected = true; }catch(_){} }
  }
}

function _readItem(doc, item, z, parentGroup){
  var out = { uuid: String(item.uuid), bounds: _bg(item), z: z, parentGroup: parentGroup, isBlend: false, paths: [], inks: {}, fillHint: null, flat: true };
  _readInto(doc, item, out);
  var best = 0;
  for (var i = 0; i < out.paths.length; i++){
    var p = out.paths[i], pts = p.pts || p.subpaths[0], box = _ptsArea(pts);
    if (p.fill && box > best){ best = box; out.fillHint = p.fill; }
  }
  return out;
}
function _ptsArea(pts){
  var a = 1e30, b = -1e30, c = 1e30, d = -1e30;
  for (var i = 0; i < pts.length; i++){
    if (pts[i][0] < a) a = pts[i][0]; if (pts[i][0] > b) b = pts[i][0];
    if (pts[i][1] < c) c = pts[i][1]; if (pts[i][1] > d) d = pts[i][1];
  }
  return (b - a) * (d - c);
}

// opts.module === 'mosaic' with one plain group: its children are the ramp variants.
function r2v_readArt(uuidsJson, optsJson){
  return _guard(function(doc){
    var uuids = JSON.parse(uuidsJson), opts = optsJson ? JSON.parse(optsJson) : {}, items = [], missing = 0;
    var list = [];
    for (var i = 0; i < uuids.length; i++){
      var it = _byUuid(doc, uuids[i]);
      if (it) list.push(it); else missing++;
    }
    if (opts.module === 'mosaic' && list.length === 1 && list[0].typename === 'GroupItem' && !list[0].clipped){
      var group = list[0], n = group.pageItems.length;
      for (var c = n - 1; c >= 0; c--) items.push(_readItem(doc, group.pageItems[c], n - 1 - c, String(group.uuid)));
    } else {
      // uuids arrive top-first, as Illustrator lists the selection. Members of one group
      // (a mosaic cell reopened from a result) keep their stacking order.
      var shared = list.length > 1 && list[0].parent.typename === 'GroupItem' ? list[0].parent : null;
      for (var m = 1; shared && m < list.length; m++) if (list[m].parent !== shared) shared = null;
      for (var k = 0; k < list.length; k++){
        items.push(_readItem(doc, list[k], list.length - 1 - k, shared ? String(shared.uuid) : null));
      }
    }
    return _ok({ items: items, missing: missing });
  });
}

// ---- letters ----

function r2v_listFonts(){
  try{
    var out = [], fonts = app.textFonts;
    for (var i = 0; i < fonts.length; i++) out.push({ name: fonts[i].name, family: fonts[i].family, style: fonts[i].style });
    return _ok({ fonts: out });
  }catch(e){ return _err('HOST', e); }
}

// Letters become outlines through Illustrator itself, so every font it can use works here.
// The temporary text is gone before the script ends, so the document stays as it was.
function r2v_textGlyphs(charsJson, fontName){
  return _guard(function(doc){
    var chars = JSON.parse(charsJson), font;
    try{ font = app.textFonts.getByName(fontName); }
    catch(_){ return _err('FONT', 'The font "' + fontName + '" is not available.'); }
    var layer = doc.activeLayer;
    if (_layerBlocked(layer)){
      layer = null;
      for (var l = 0; l < doc.layers.length; l++) if (!_layerBlocked(doc.layers[l])){ layer = doc.layers[l]; break; }
      if (!layer) return _err('LOCKED', 'Every layer is locked or hidden. Unlock one and try again.');
    }
    var keep = [], s = doc.selection, i;
    for (i = 0; i < s.length; i++) keep.push(s[i]);
    var EM = 64, items = [], missing = [];
    for (i = 0; i < chars.length; i++){
      var tf = layer.textFrames.pointText([i * EM * 2, 0]);
      tf.contents = chars[i];
      tf.textRange.characterAttributes.textFont = font;
      tf.textRange.characterAttributes.size = EM;
      var outlined = tf.createOutline();
      var item = _readItem(doc, outlined, i, null);
      var b = _bg(outlined);
      outlined.remove();
      if (!item.paths.length){ missing.push(chars[i]); continue; }
      // same height and baseline for every letter, so a line of text stays level
      var cx = (b[0] + b[2]) / 2, half = EM * 0.35;
      item.bounds = [cx - half, EM * 0.78, cx + half, -EM * 0.24];
      item.uuid = 'text:' + fontName + ':' + i;
      item.ch = chars[i];
      item.builtin = true;
      items.push(item);
    }
    doc.selection = null;
    for (i = 0; i < keep.length; i++){ try{ keep[i].selected = true; }catch(_){} }
    return _ok({ items: items, missing: missing });
  });
}

// ---- saved art ----

function _drawPathInto(container, data, doc){
  var pts = data.pts, p = container.pathItems.add(), anchors = [], i;
  for (i = 0; i < pts.length; i++) anchors.push([pts[i][0], pts[i][1]]);
  p.setEntirePath(anchors);
  for (i = 0; i < pts.length; i++){
    p.pathPoints[i].leftDirection = [pts[i][2], pts[i][3]];
    p.pathPoints[i].rightDirection = [pts[i][4], pts[i][5]];
  }
  p.closed = data.closed !== false;
  return p;
}

function _paintNew(p, data, doc){
  p.filled = !!data.fill;
  if (data.fill) p.fillColor = _makeColor(doc, { hex: data.fill });
  var open = data.closed === false;
  p.stroked = !!data.stroke || (open && !data.fill);
  if (p.stroked){
    p.strokeColor = _makeColor(doc, { hex: data.stroke || '#000000' });
    p.strokeWidth = data.sw > 0 ? data.sw : 1;
  }
}

// Puts guides or shapes saved in a preset back on the artboard as real, editable paths,
// added to the selection so they take effect straight away.
function r2v_placeArt(itemsJson){
  return _guard(function(doc){
    var items = JSON.parse(itemsJson), layer = doc.activeLayer;
    if (_layerBlocked(layer) || _isSourceLayer(layer)){
      layer = null;
      for (var l = 0; l < doc.layers.length; l++){
        if (!_isSourceLayer(doc.layers[l]) && !_layerBlocked(doc.layers[l])){ layer = doc.layers[l]; break; }
      }
      if (!layer) return _err('LOCKED', 'Every layer is locked or hidden. Unlock one and try again.');
    }
    var g = layer.groupItems.add();
    g.name = 'R2V saved art';
    for (var i = 0; i < items.length; i++){
      for (var j = 0; j < items[i].paths.length; j++){
        var data = items[i].paths[j];
        if (data.subpaths){
          var cp = g.compoundPathItems.add(), first = null;
          for (var k = 0; k < data.subpaths.length; k++){
            var sp = _drawPathInto(cp, { pts: data.subpaths[k], closed: true }, doc);
            if (!first) first = sp;
          }
          if (first) _paintNew(first, data, doc);
        } else _paintNew(_drawPathInto(g, data, doc), data, doc);
      }
    }
    g.selected = true;
    return _ok({ uuid: String(g.uuid) });
  });
}

// ---- placing results ----

var R2V_SOURCE_LAYER = 'R2V Source';

function _isSourceLayer(layer){ return layer.name === R2V_SOURCE_LAYER; }

// Results never go on the source layer, even when someone has shown and unlocked it:
// generating hides and locks that layer again, which would take the result with it.
function _targetFor(doc, image, replaced, note){
  if (replaced && !_isSourceLayer(replaced.layer)) return replaced.layer;
  if (image && !_isSourceLayer(image.layer) && !_layerBlocked(image.layer)) return image.layer;
  if (note && note.origLayer){
    try{ var l = doc.layers.getByName(note.origLayer); if (!_isSourceLayer(l) && !_layerBlocked(l)) return l; }catch(_){}
  }
  if (image && !_isSourceLayer(image.layer)) _fail('LOCKED', 'The image\'s layer is locked or hidden. Unlock it and try again.');
  for (var i = 0; i < doc.layers.length; i++){
    if (!_isSourceLayer(doc.layers[i]) && !_layerBlocked(doc.layers[i])) return doc.layers[i];
  }
  var made = doc.layers.add();
  made.name = 'R2V Results';
  return made;
}

// A result stranded on the locked source layer by an older version can't be changed until it's unlocked.
function _removeOldResult(doc, old){
  var layer = old.layer, wasLocked = layer.locked, wasVisible = layer.visible;
  layer.locked = false; layer.visible = true;
  _removeOld(doc, old);
  layer.visible = wasVisible; layer.locked = wasLocked;
}

function _placeAboveOld(g, old, image, layer){
  if (old && old.layer === layer) g.move(old, ElementPlacement.PLACEBEFORE);
  else if (image && image.layer === layer) g.move(image, ElementPlacement.PLACEBEFORE);
}

function _removeSymbols(doc, suffix){
  for (var i = doc.symbols.length - 1; i >= 0; i--){
    var s = doc.symbols[i];
    if (s.name.indexOf('R2V ') === 0 && (!suffix || s.name.indexOf(suffix) > 0)){
      try{ s.remove(); }catch(_){}   // refuses while another result still uses it
    }
  }
}

function _findOldResult(doc, job){
  var im = _byUuid(doc, job.imageUuid);
  job.imageTag = im ? _tagOf(im) : null;
  if (job.replaceUuid) return _byUuid(doc, job.replaceUuid);
  if (!job.replace) return null;
  for (var l = 0; l < doc.layers.length; l++){
    var groups = doc.layers[l].groupItems;
    for (var g = 0; g < groups.length; g++){
      var n = _resultNote(groups[g]);
      if (!n || n.module !== job.module) continue;
      if (String(n.imageUuid) === String(job.imageUuid) || (n.imageTag && n.imageTag === job.imageTag)) return groups[g];
    }
  }
  return null;
}

// A background behind the art, and a mask to the image's edge, both inside the result group.
function _decorate(doc, g, job){
  var f = job.frame, w = f[2] - f[0], h = f[1] - f[3];
  if (job.bg){
    var box = f;
    if (job.bgPad > 0){
      // a margin around everything drawn, as art may run past the image
      var gb = g.geometricBounds, pad = w * job.bgPad / 100;
      box = [Math.min(f[0], gb[0]) - pad, Math.max(f[1], gb[1]) + pad, Math.max(f[2], gb[2]) + pad, Math.min(f[3], gb[3]) - pad];
    }
    var back = g.pathItems.rectangle(box[1], box[0], box[2] - box[0], box[1] - box[3]);
    back.stroked = false; back.filled = true;
    back.fillColor = _makeColor(doc, job.bg, job.richBlack);
    back.name = 'R2V background';
    back.move(g, ElementPlacement.PLACEATEND);
  }
  if (job.clipFrame){
    var mask = g.pathItems.rectangle(f[1], f[0], w, h);
    mask.move(g, ElementPlacement.PLACEATBEGINNING);
    g.clipped = true;
  }
}

function _finish(doc, g, job, image, oldNote){
  _decorate(doc, g, job);
  var srcState = oldNote ? oldNote.srcState : null;
  g.name = 'R2V ' + job.module.charAt(0).toUpperCase() + job.module.substring(1);
  // the old result's note may describe a layer state someone has since changed by hand
  if (srcState && srcState.mode === 'move' && !_isSourceLayer(image.layer)) srcState = null;
  if (srcState && srcState.mode === 'hide' && !image.hidden) srcState = null;
  if (!srcState) srcState = _afterGenerate(doc, image, job.srcAfter, g.layer);
  else _rehideSource(doc, srcState);
  var artTags = [], artUuids = job.artUuids || [];
  for (var a = 0; a < artUuids.length; a++){
    var art = _byUuid(doc, artUuids[a]);
    artTags.push(art ? _ensureTag(art) : null);
  }
  g.note = 'r2v:' + JSON.stringify({ v: 1, module: job.module, imageUuid: String(image.uuid), imageTag: _ensureTag(image),
                                     artUuids: artUuids, artTags: artTags, settings: job.settings, srcState: srcState });
  doc.selection = null;
  // selecting is a convenience: the result is already placed, so a refusal here mustn't fail the job
  try{ g.selected = true; }catch(_){}
}

function _rehideSource(doc, state){
  if (state.mode !== 'move') return;
  try{
    var s = doc.layers.getByName(R2V_SOURCE_LAYER);
    s.visible = false; s.locked = true;
  }catch(_){}
}

function _afterGenerate(doc, image, mode, resultLayer){
  if (!image || mode === 'leave' || !mode) return null;
  // an image already on the source layer belongs back where the result now is
  var origLayer = _isSourceLayer(image.layer) && resultLayer ? resultLayer.name : image.layer.name;
  var state = { mode: mode, origLayer: origLayer, wasHidden: !!image.hidden };
  if (mode === 'hide'){ image.hidden = true; return state; }
  var active = doc.activeLayer, src = null;
  try{ src = doc.layers.getByName(R2V_SOURCE_LAYER); }catch(_){}
  if (!src){
    src = doc.layers.add();
    src.name = R2V_SOURCE_LAYER;
    src.move(image.layer, ElementPlacement.PLACEAFTER);
  }
  src.locked = false; src.visible = true;
  image.move(src, ElementPlacement.PLACEATBEGINNING);
  src.visible = false; src.locked = true;
  try{ doc.activeLayer = active; }catch(_){}
  return state;
}

function _noteFor(job, image){
  return 'r2v:' + JSON.stringify({ v: 1, module: job.module, imageUuid: String(image.uuid), imageTag: _ensureTag(image),
                                   artUuids: [], artTags: [], settings: job.settings, srcState: null, partial: true });
}

function _applyInks(doc, g, inks, rich){
  if (!inks || !inks.length) return;
  var made = {};
  var walk = function(group){
    for (var i = group.pageItems.length - 1; i >= 0; i--){
      var it = group.pageItems[i];
      if (it.typename !== 'GroupItem') continue;
      var m = /^r2vink(\d+)/.exec(it.name);
      if (m){
        var idx = m[1];
        if (!made[idx]) made[idx] = _makeColor(doc, inks[+idx], rich);
        _paint(it, made[idx]);
        it.name = '';
        // overlapping process inks have to darken each other, as on a press
        if (inks[+idx].multiply) it.blendingMode = BlendModes.MULTIPLY;
      } else walk(it);
    }
  };
  walk(g);
}

// Several selected objects become one group here, at Generate, so the result has a single
// source to remember, hide and restore. Nothing changes in the document before this.
function _sourceFor(doc, job){
  var ids = String(job.imageUuid).split(',');
  if (ids.length === 1) return _byUuid(doc, ids[0]);
  var items = [];
  for (var i = 0; i < ids.length; i++){
    var it = _byUuid(doc, ids[i]);
    if (!it) _fail('IMAGE_GONE', 'One of the selected shapes was deleted.');
    items.push(it);
  }
  var g = items[0].layer.groupItems.add();
  g.move(items[0], ElementPlacement.PLACEBEFORE);
  for (var m = 0; m < items.length; m++) items[m].move(g, ElementPlacement.PLACEATEND);
  g.name = 'R2V letters';
  job.imageUuid = String(g.uuid);
  return g;
}

function r2v_placeSvg(svgPath, jobJson){
  return _guard(function(doc){
    var job = JSON.parse(jobJson);
    var image = _sourceFor(doc, job);
    var old = _findOldResult(doc, job);
    var oldNote = old ? _resultNote(old) : null;
    var layer = _targetFor(doc, image, old, oldNote && oldNote.srcState);
    if (_layerBlocked(layer)) _fail('LOCKED', 'The target layer is locked or hidden. Unlock it and try again.');

    var uil = app.userInteractionLevel;
    app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
    var g;
    try{ g = layer.groupItems.createFromFile(new File(svgPath)); }
    finally{ app.userInteractionLevel = uil; }

    var frame = null;
    for (var i = 0; i < g.pageItems.length; i++){
      if (g.pageItems[i].name === 'r2vframe'){ frame = g.pageItems[i]; break; }
    }
    if (!frame){ g.remove(); return _err('HOST', 'The SVG import lost its frame.'); }
    var fb = _bg(frame);
    g.translate(job.frame[0] - fb[0], job.frame[1] - fb[1]);
    frame.remove();

    _applyInks(doc, g, job.inks, job.richBlack);

    _placeAboveOld(g, old, image, layer);
    if (old) _removeOldResult(doc, old);

    _finish(doc, g, job, image, oldNote);
    return _ok({ uuid: String(g.uuid), count: g.pageItems.length });
  });
}

function _removeOld(doc, old){
  var hadSymbols = old.symbolItems.length > 0;
  old.remove();
  if (hadSymbols) _removeSymbols(doc);
}

// ---- symbols ----

// Stack cells share one frame so variants keep their place in the cell; an unpainted
// rectangle stretches each symbol to that frame. Duplicating placed instances costs
// a quarter of adding, sizing and rotating a new one, so instances of a look are cloned.
function _embedAll(item){
  if (item.typename === 'PlacedItem') item.embed();
  else if (item.typename === 'GroupItem'){
    for (var i = item.placedItems.length - 1; i >= 0; i--) item.placedItems[i].embed();
    for (var g = 0; g < item.groupItems.length; g++) _embedAll(item.groupItems[g]);
  }
}

function _makeMaster(doc, variant, frame, tag){
  var dup = variant.duplicate(), src = dup;
  // symbols can't hold linked pictures; embedding replaces the copy with a new item at the same spot
  if (dup.typename === 'PlacedItem'){
    dup.embed();
    src = dup = variant.parent.rasterItems[0];
  } else _embedAll(dup);
  if (frame){
    var tmp = variant.layer.groupItems.add();
    dup.move(tmp, ElementPlacement.PLACEATBEGINNING);
    var r = tmp.pathItems.rectangle(frame[1], frame[0], frame[2] - frame[0], frame[1] - frame[3]);
    r.filled = false; r.stroked = false; r.name = 'r2vcell';
    r.move(tmp, ElementPlacement.PLACEATEND);
    src = tmp;
  }
  var sym = doc.symbols.add(src, SymbolRegistrationPoint.SYMBOLCENTERPOINT);
  sym.name = 'R2V ' + tag;
  src.remove();
  return sym;
}

function r2v_symbolsBegin(jobJson){
  return _guard(function(doc){
    var job = JSON.parse(jobJson);
    var image = _sourceFor(doc, job);
    var old = _findOldResult(doc, job);
    var oldNote = old ? _resultNote(old) : null;
    var layer = _targetFor(doc, image, old, oldNote && oldNote.srcState);
    if (_layerBlocked(layer)) _fail('LOCKED', 'The target layer is locked or hidden. Unlock it and try again.');

    var f = new File(job.symbolsPath); f.encoding = 'UTF-8';
    if (!f.open('r')) return _err('HOST', 'Cannot read the symbol list.');
    var rows = f.read().split('\n'); f.close();
    if (rows.length && rows[rows.length - 1] === '') rows.pop();

    var variants = [], stamp = String(new Date().getTime()).slice(-6), masters = [], imported = [], i;
    if (job.variantSvgs){
      // built-in art isn't in the document yet: bring it in just long enough to make symbols
      var uil = app.userInteractionLevel;
      app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
      try{
        for (i = 0; i < job.variantSvgs.length; i++){
          var ig = layer.groupItems.createFromFile(new File(job.variantSvgs[i]));
          for (var ip = 0; ip < ig.pathItems.length; ip++){
            if (ig.pathItems[ip].name === 'r2vframe'){ ig.pathItems[ip].name = 'r2vcell'; break; }
          }
          imported.push(ig);
          variants.push(ig);
        }
      }finally{ app.userInteractionLevel = uil; }
    } else for (i = 0; i < job.variants.length; i++){
      var v = _byUuid(doc, job.variants[i]);
      if (!v) return _err('ART_GONE', 'A shape used by this result was deleted. Select the shapes again.');
      variants.push(v);
    }
    var frame = null;
    if (job.stack){
      frame = [1e30, -1e30, -1e30, 1e30];
      for (i = 0; i < variants.length; i++){
        var b = _bg(variants[i]);
        frame = [Math.min(frame[0], b[0]), Math.max(frame[1], b[1]), Math.max(frame[2], b[2]), Math.min(frame[3], b[3])];
      }
    }
    for (i = 0; i < variants.length; i++) masters.push(_makeMaster(doc, variants[i], frame, job.module + ' v' + i + ' ' + stamp));
    for (i = 0; i < imported.length; i++) imported[i].remove();
    var g = layer.groupItems.add();
    _placeAboveOld(g, old, image, layer);
    // marked as a result from the start, so if part of this job is undone the next Generate replaces what's left
    if (image) g.note = _noteFor(job, image);

    $.global.R2V_JOB = { job: job, rows: rows, next: 0, masters: masters, group: g, protos: {}, old: old, oldNote: oldNote, image: image, stamp: stamp };
    return _ok({ total: rows.length });
  });
}

function r2v_symbolsChunk(n){
  return _guard(function(doc){
    var st = $.global.R2V_JOB;
    if (!st) return _err('HOST', 'No symbol job is running.');
    var end = Math.min(st.rows.length, st.next + n), g = st.group;
    for (var i = st.next; i < end; i++){
      var r = st.rows[i].split(' ');
      var v = +r[0], x = +r[1], y = +r[2], key = r[0] + '|' + r[3] + '|' + r[4];
      var p = st.protos[key], si;
      if (p){
        si = p.item.duplicate();
        si.translate(x - p.x, y - p.y);
      } else {
        si = g.symbolItems.add(st.masters[v]);
        var sc = +r[3] * 100;
        if (sc !== 100) si.resize(sc, sc);
        var deg = +r[4] * 180 / Math.PI;
        if (deg) si.rotate(deg);
        var b = si.geometricBounds;
        si.translate(x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2);
        st.protos[key] = { item: si, x: x, y: y };
      }
    }
    st.next = end;
    return _ok({ done: end, total: st.rows.length });
  });
}

// One script run is one undo step. Jobs small enough to finish quickly run whole, so
// Ctrl+Z removes them at once; larger ones go in chunks to show progress and allow Cancel.
function r2v_symbolsAll(jobJson){
  var b = JSON.parse(r2v_symbolsBegin(jobJson));
  if (!b.ok) return JSON.stringify(b);
  var c = JSON.parse(r2v_symbolsChunk(b.total));
  if (!c.ok) return JSON.stringify(c);
  return r2v_symbolsEnd('{}');
}

function _breakAll(group){
  var syms = group.symbolItems;
  for (var i = syms.length - 1; i >= 0; i--) syms[i].breakLink();
  for (var g = group.groupItems.length - 1; g >= 0; g--){
    var kids = group.groupItems[g].pathItems;
    for (var k = kids.length - 1; k >= 0; k--){
      if (kids[k].name === 'r2vcell') kids[k].remove();
    }
  }
}

function r2v_symbolsEnd(optsJson){
  return _guard(function(doc){
    var opts = optsJson ? JSON.parse(optsJson) : {}, st = $.global.R2V_JOB;
    $.global.R2V_JOB = null;
    if (!st) return _err('HOST', 'No symbol job is running.');
    if (opts.cancelled){
      st.group.remove();
      for (var c = 0; c < st.masters.length; c++){ try{ st.masters[c].remove(); }catch(_){} }
      return _ok({ cancelled: true });
    }
    if (st.old) _removeOldResult(doc, st.old);
    if (st.job.expand){
      _breakAll(st.group);
      _removeSymbols(doc, st.stamp);
    }
    _finish(doc, st.group, st.job, st.image, st.oldNote);
    return _ok({ uuid: String(st.group.uuid), count: st.group.pageItems.length });
  });
}

function r2v_expandResult(uuid){
  return _guard(function(doc){
    var g = _byUuid(doc, uuid);
    if (!g || !_resultNote(g)) return _err('HOST', 'Select an R2V result first.');
    var n = g.symbolItems.length;
    if (n){ _breakAll(g); _removeSymbols(doc); }
    return _ok({ expanded: n });
  });
}

function r2v_restoreSource(uuid){
  return _guard(function(doc){
    var g = _byUuid(doc, uuid), note = g ? _resultNote(g) : null;
    if (!note) return _err('HOST', 'Select an R2V result first.');
    var image = _resultImage(doc, note);
    if (!image) return _err('IMAGE_GONE', 'The source image was deleted.');
    var st = note.srcState;
    if (!st) return _ok({ restored: false });
    var src = null;
    try{ src = doc.layers.getByName(R2V_SOURCE_LAYER); }catch(_){}
    if (st.mode === 'move' && src && image.layer === src){
      src.locked = false; src.visible = true;
      image.move(g, ElementPlacement.PLACEAFTER);
      if (src.pageItems.length === 0) src.remove();
      else { src.visible = false; src.locked = true; }
    }
    image.hidden = !!st.wasHidden;
    note.srcState = null;
    g.note = 'r2v:' + JSON.stringify(note);
    return _ok({ restored: true });
  });
}
