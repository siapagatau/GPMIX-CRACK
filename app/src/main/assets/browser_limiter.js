var GpkLimiter = function(value, value2) {
  this.rate = value;
  this.cap = value * value2;
  this.tokens = this.cap;
  this.last = -1;
  this.dropped = 0;
  this.sent = 0;
};
GpkLimiter.prototype.take = function(value, items, items2, value2) {
  if (this.last >= 0) {
    this.tokens = Math.min(this.cap, (this.tokens + (((((Math.max(0, value - this.last)) / 1000)) * this.rate))));
  }
  this.last = value;
  var count = items.length, tokens = count - this.tokens;
  if ((tokens <= 0)) {
    return this.tokens -= count, this.sent += count, [items, items2];
  }
  var ceiled = Math.ceil(count / value2), items3 = [], value3 = 0, j, idx;
  for (j = 0; (j < ceiled); j++) {
    var value4 = (j * value2), min = Math.min(count, value4 + value2), flag = true;
    if ((value3 < tokens)) {
      for (idx = value4; idx < min; idx++) {
        if ((items[idx] !== 0) || (items2[idx] !== 0)) {
          flag = false;
          break;
        }
      }
    } else {
      flag = false;
    }
    if (flag) {
      value3 += min - value4;
    } else {
      items3.push(j);
    }
  }
  this.dropped += value3;
  this.sent += count - value3;
  this.tokens = Math.max(-this.cap, (this.tokens - ((count - value3))));
  if ((value3 === 0)) {
    return [items, items2];
  }
  var buffer = new Float32Array(count - value3), buffer2 = new Float32Array(count - value3), value5 = 0;
  for (var i = 0; (i < items3.length); i++) {
    var value6 = (items3[i] * value2), min2 = Math.min(count, (value6 + value2));
    buffer.set(items.subarray(value6, min2), value5);
    buffer2.set(items2.subarray(value6, min2), value5);
    value5 += min2 - value6;
  }
  return [buffer, buffer2];
};
