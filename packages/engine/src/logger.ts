const config = {
  BM: true,
  Main: true,
  War: false,
};


export const createLogger = (flag: 'Main' | 'BM' | 'War') => {
  return function log(...args: any) {
    if (config[flag] === true) {
      // console.log(`[${flag}]`, ...args);
      console.log.apply(console, [`[${flag}]`, ...args]);
    }
  }
}
