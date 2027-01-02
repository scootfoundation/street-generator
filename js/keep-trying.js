// A busy server now and then turns one file of a hundred away. Ask for it again rather than give up on the whole street.
const PAUSES = [400, 1500, 4000, 8000]; // milliseconds before each further try

const wait = ms => new Promise(r => setTimeout(r, ms * (0.8 + Math.random() * 0.4)));

/** runs job() until it works, five times at most; the last failure is passed on */
export async function keepTrying(job, pauses = PAUSES) {
  for (const ms of pauses)
    try {
      return await job();
    } catch (e) {
      if (e.final) throw e;
      console.warn('trying again:', e?.message || e);
      await wait(ms);
    }
  return job();
}

/** a file, read by read(response). A file that is not there is not asked for again */
export const getFile = (url, read, pauses) =>
  keepTrying(async () => {
    const r = await fetch(url);
    if (!r.ok) throw Object.assign(Error(url + ' ' + r.status), { final: r.status === 404 });
    return read(r);
  }, pauses);
