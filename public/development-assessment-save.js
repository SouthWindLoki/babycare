export function createAssessmentSaves(write, onChange) {
  const saves = new Map();

  function save({ ageMonths, birthday, responses }) {
    const key = `${birthday}:${ageMonths}`;
    const previous = saves.get(key);
    const snapshot = { ageMonths, birthday, responses: [...responses] };
    const entry = { snapshot, status: 'saving' };
    const finish = (status, error) => {
      if (saves.get(key) !== entry) return;
      entry.status = status;
      if (error) entry.error = error;
      if (status === 'saved') delete entry.snapshot;
      onChange(ageMonths, birthday);
    };
    entry.request = Promise.resolve(previous?.request).catch(() => {})
      .then(() => write(snapshot))
      .then(() => finish('saved'))
      .catch(error => {
        finish('error', error);
        throw error;
      });
    saves.set(key, entry);
    onChange(ageMonths, birthday);
    return entry.request;
  }

  function get(ageMonths, birthday) {
    return saves.get(`${birthday}:${ageMonths}`);
  }

  function retry(ageMonths, birthday) {
    const entry = get(ageMonths, birthday);
    if (entry?.status === 'error') return save(entry.snapshot);
  }

  return { save, get, retry };
}
