/*
 * JSON polyfill for ExtendScript engines lacking native JSON.
 * Provides JSON.stringify(value, replacer?, space?) and JSON.parse(text).
 * - replacer is ignored
 * - space (number or string) is honored for stringify
 * - Date.prototype.toJSON is added if missing
 * - parse() uses eval on the trusted input (commands originate from our MCP)
 */

if (typeof JSON !== 'object') {
    JSON = {};
}

(function () {
    function f(n) { return n < 10 ? '0' + n : n; }

    if (typeof Date.prototype.toJSON !== 'function') {
        Date.prototype.toJSON = function () {
            return isFinite(this.valueOf())
                ? this.getUTCFullYear() + '-' +
                  f(this.getUTCMonth() + 1) + '-' +
                  f(this.getUTCDate()) + 'T' +
                  f(this.getUTCHours()) + ':' +
                  f(this.getUTCMinutes()) + ':' +
                  f(this.getUTCSeconds()) + 'Z'
                : null;
        };
    }

    var escMap = {
        '\\': '\\\\',
        '"' : '\\"',
        '\b': '\\b',
        '\f': '\\f',
        '\n': '\\n',
        '\r': '\\r',
        '\t': '\\t'
    };

    function quote(s) {
        var out = '"';
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            var code = s.charCodeAt(i);
            if (escMap.hasOwnProperty(c)) {
                out += escMap[c];
            } else if (code < 0x20 || (code >= 0x7f && code <= 0x9f) ||
                       (code >= 0x2028 && code <= 0x2029)) {
                var hex = code.toString(16);
                while (hex.length < 4) hex = '0' + hex;
                out += '\\u' + hex;
            } else {
                out += c;
            }
        }
        return out + '"';
    }

    function str(key, holder, gap, indent) {
        var value = holder[key];
        if (value && typeof value === 'object' && typeof value.toJSON === 'function') {
            value = value.toJSON(key);
        }
        if (value === null) return 'null';
        if (value === undefined) return undefined;

        var t = typeof value;
        if (t === 'number')  return isFinite(value) ? String(value) : 'null';
        if (t === 'boolean') return String(value);
        if (t === 'string')  return quote(value);

        if (t === 'object') {
            var newGap = gap + indent;
            var partial = [];

            if (Object.prototype.toString.call(value) === '[object Array]') {
                for (var i = 0; i < value.length; i++) {
                    partial[i] = str(i, value, newGap, indent) || 'null';
                }
                if (partial.length === 0) return '[]';
                if (indent) return '[\n' + newGap + partial.join(',\n' + newGap) + '\n' + gap + ']';
                return '[' + partial.join(',') + ']';
            }

            for (var k in value) {
                if (Object.prototype.hasOwnProperty.call(value, k)) {
                    var v = str(k, value, newGap, indent);
                    if (v !== undefined) {
                        partial.push(quote(k) + (indent ? ': ' : ':') + v);
                    }
                }
            }
            if (partial.length === 0) return '{}';
            if (indent) return '{\n' + newGap + partial.join(',\n' + newGap) + '\n' + gap + '}';
            return '{' + partial.join(',') + '}';
        }

        return undefined;
    }

    if (typeof JSON.stringify !== 'function') {
        JSON.stringify = function (value, replacer, space) {
            var indent = '';
            if (typeof space === 'number') {
                for (var i = 0; i < space; i++) indent += ' ';
            } else if (typeof space === 'string') {
                indent = space;
            }
            return str('', { '': value }, '', indent);
        };
    }

    if (typeof JSON.parse !== 'function') {
        JSON.parse = function (text) {
            text = String(text);
            if (!/^\s*[\{\[\"]/.test(text) &&
                !/^\s*-?\d/.test(text) &&
                !/^\s*(true|false|null)\s*$/.test(text)) {
                throw new SyntaxError('Not valid JSON: ' + text.substring(0, 80));
            }
            return eval('(' + text + ')');
        };
    }
})();
