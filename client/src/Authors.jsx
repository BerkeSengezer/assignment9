import { useState } from 'react';

export default function Authors({ authors, error, busy, isAdmin, onAdd, onEdit, onDelete }) {
  const [editing, setEditing] = useState(null);

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const born = fields.get('born');
    const author = { name: fields.get('name'), ...(born ? { born: Number(born) } : {}) };
    if (editing) onEdit(editing.id, { ...author, born: born ? Number(born) : null }, () => setEditing(null));
    else onAdd(author, () => form.reset());
  }

  return (
    <section>
      <h2>Authors</h2>
      {error && <p role="alert">{error}</p>}
      <form key={editing?.id ?? "new"} onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>Name<input name="name" defaultValue={editing?.name} required maxLength={100} /></label>
          <label>Birth year<input name="born" defaultValue={editing?.born} type="number" min={1000} max={new Date().getFullYear()} /></label>
          <button type="submit">{editing ? 'Save author' : 'Add author'}</button>
          {editing && <button type="button" onClick={() => setEditing(null)}>Cancel</button>}
        </fieldset>
      </form>
      {authors === null && !error && <p role="status">Loading authors…</p>}
      {authors?.length === 0 && <p>Add an author before adding a book.</p>}
      {authors?.length > 0 && (
        <ul>
          {authors.map((author) => (
            <li key={author.id}>
              {author.name}{' '}
              {isAdmin && (
                <>
                  <button type="button" disabled={busy} onClick={() => setEditing(author)}>Edit</button>
                  <button type="button" disabled={busy || editing?.id === author.id}
                    onClick={() => onDelete(author.id)} aria-label={`Delete ${author.name}`}>Delete</button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
