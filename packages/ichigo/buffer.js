function removePaddingLeft(value) {
    var pos;
    var i = 0;
    while (true) {
        if (value[i] !== 0) break;
        pos = i++;
    }
    return value.slice(pos + 1)
}
function zeroPadBuffer(buf, max_digits) {
    var baseBuf = Buffer.alloc(max_digits);
    buf.copy(baseBuf, baseBuf.length - buf.length)
    return baseBuf;
}

/*

String
  │
Buffer ─────┐
  │         │
Integer───Binary

Buffer  => String, Integer, Binary
String  => Buffer
Integer => Buffer, Binary
Binary  => Buffer, Integer

・Binary と Integer または Buffer
Binary を Integer にし Buffer.from の引数として使う場合、0〜255（1バイト）までしか使用できません。
2バイト以上の Binary を扱い、Buffer に変換したい場合 Binary を Buffer に変換する方法を使用してください。

・binTo*、*ToBinに関して
binTo*、*ToBinは内部的にparseIntとtoStringを使用します。
巨大なバイナリは正常に変換できません。エラーが発生します。

*/

export default {
    strToBuffer: function(value, max_digits) {
        return zeroPadBuffer(Buffer.from(value), max_digits);
    },
    intToBuffer: function(value, max_digits) {
        // var buf = Buffer.allocUnsafe(max_digits);
        // buf.writeIntBE(value, 0, buf.length);
        // return buf;
        var value_fixed = value.toString(16);
        if (value_fixed.length % 2 == 1) {
            value_fixed = "0" + value_fixed;
        }
        return zeroPadBuffer(Buffer.from(value_fixed, "hex"), max_digits);
    },
    binToBuffer: function(value) {
        if (value.length > Number.MAX_SAFE_INTEGER.toString(2).length) {
            throw new Error("Overflowed binary");
        }
        var valueHex = parseInt(value.join(''), 2).toString(16);
        if (valueHex.length % 2 === 1) {
            valueHex = "0" + valueHex;
        }
        return Buffer.from(valueHex, "hex");
    },
    bufferToInt: function(buffer) {
        return parseInt(buffer.toString("hex"), 16);
    },
    bufferToStr: function(buffer) {
        return removePaddingLeft(buffer).toString();
    },
    bufferToBin: function(buffer) {
        if (buffer.length > Math.floor(Number.MAX_SAFE_INTEGER.toString(2).length / 8)) {
            throw new Error("Overflowed binary");
        }
        return [...buffer.values()].map(b => b.toString(2).padStart(8, '0')).join('').split('').map(b => parseInt(b));
    },
    intToBin: function(value) {
        if (value > Number.MAX_SAFE_INTEGER) {
            throw new Error("Overflowed binary");
        }
        return value.toString(2).padStart(8, '0').split('').map(b => parseInt(b));
    },
    binToInt: function(value) {
        if (value.length > Number.MAX_SAFE_INTEGER.toString(2).length) {
            throw new Error("Overflowed binary");
        }
        return parseInt(value.join(''), 2);
    },
    count: function(str) {
        let len = 0;
        for (let i = 0; i < str.length; i++) {
            (str[i].match(/[ -~]/)) ? len += 1 : len += 2;
        }
        return len;
    },
    splice: function(buf, start, count = -1) {
        return buf.slice(start, (count == -1 ? buf.length : start + count));
    },
    truncate: function(string, length) {
        return string.length <= length ? string: (string.substr(0, length) + "...");
    },
    getByte: function(bytes, offset, count = -1) {
        function _get(bytes, offset) {
            if (offset % 2 == 0) {
                return bytes[Math.floor(offset / 2)] >> 4;
            } else {
                return (bytes[Math.floor(offset / 2)] / 1) % 16;
            }
        }
        if (count == -1) {
            return _get(bytes, offset);
        } else {
            var result = 0;
            for (var i = 0; i < count; i++) {
                result += _get(bytes, offset + i) << (4 * (count - i - 1));
            }
            return result;
        }
    },
    removePaddingLeft: removePaddingLeft
}