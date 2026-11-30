export default function Authors({ authors, error, busy, onAdd, onDelete }) {
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const born = fields.get('born');
    onAdd({ name: fields.get('name'), ...(born ? { born: Number(born) } : {}) }, () => form.reset());
  }

  return (
    <section>
      <h2>Authors</h2>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>Name<input name="name" required maxLength={100} /></label>
          <label>Birth year<input name="born" type="number" min={1000} max={new Date().getFullYear()} /></label>
          <button type="submit">Add author</button>
        </fieldset>
      </form>
      {authors === null && !error && <p role="status">Loading authors…</p>}
      {authors?.length === 0 && <p>Add an author before adding a book.</p>}
      {authors?.length > 0 && (
        <ul>
          {authors.map((author) => (
            <li key={author.id}>
              {author.name}{' '}
              <button type="button" disabled={busy} onClick={() => onDelete(author.id)} aria-label={`Delete ${author.name}`}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
