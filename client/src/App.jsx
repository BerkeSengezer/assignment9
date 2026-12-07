import { useEffect, useState } from 'react';
import { createBook, deleteBook, editBook, listBooks, readStats, replaceBook } from './api/books.js';
import { createAuthor, deleteAuthor, editAuthor, listAuthors } from './api/authors.js';
import { useAuth } from './AuthContext.jsx';
import Authors from './Authors.jsx';
import Filters from './Filters.jsx';
import BookForm from './BookForm.jsx';
import BookRow from './BookRow.jsx';
import Stats from './Stats.jsx';

const initialFilters = { q: '', genre: '', read: '', author: '', tag: '', sort: '', order: 'asc' };
const pageSize = 10;

export default function App() {
  const { user, logout } = useAuth();
  const [filters, setFilters] = useState(initialFilters);
  const [books, setBooks] = useState(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [authors, setAuthors] = useState(null);
  const [authorError, setAuthorError] = useState('');
  const [listError, setListError] = useState('');

  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [version, setVersion] = useState(0);
  const [formKey, setFormKey] = useState(0);
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setBooks(null);
    setListError('');
    listBooks({ ...filters, limit: pageSize, page }, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
      setTotal(result.total);
      if (page > lastPage) setPage(lastPage);
      else setBooks(result.books);
    }).catch((error) => {
      if (!controller.signal.aborted && error.name !== 'AbortError') setListError(error.message);
    });
    return () => controller.abort();
  }, [filters, page, version]);

  useEffect(() => {
    const controller = new AbortController();
    setAuthorError('');
    listAuthors(controller.signal).then((result) => {
      if (!controller.signal.aborted) setAuthors(result);
    }).catch((error) => {
      if (!controller.signal.aborted && error.name !== 'AbortError') setAuthorError(error.message);
    });
    return () => controller.abort();
  }, [version]);

  useEffect(() => {
    const controller = new AbortController();
    setStatsError('');
    readStats(controller.signal).then((result) => {
      if (!controller.signal.aborted) setStats(result);
    }).catch((error) => {
      if (!controller.signal.aborted && error.name !== 'AbortError') setStatsError(error.message);
    });
    return () => controller.abort();
  }, [version]);

  async function makeChange(operation, onSuccess) {
    setBusy(true);
    setSaveError('');
    try {
      await operation();
      onSuccess?.();
      setVersion((previous) => previous + 1);
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function submitBook(fields) {
    makeChange(() => editing ? replaceBook(editing.id, fields) : createBook(fields), () => {
      setEditing(null);
      setFormKey((previous) => previous + 1);
    });
  }

  return (
    <main>
      <h1>Reading List</h1>
      <p>{user.email} ({user.role})</p>
      <button type="button" onClick={() => logout()}>Log out</button>
      <Stats data={stats} error={statsError} />
      {saveError && <p role="alert">{saveError}</p>}
      <Authors authors={authors} error={authorError} busy={busy} isAdmin={user.role === 'admin'}
        onEdit={(id, fields, onSuccess) => makeChange(() => editAuthor(id, fields), onSuccess)}
        onAdd={(fields, onSuccess) => makeChange(() => createAuthor(fields), onSuccess)}
        onDelete={(id) => makeChange(() => deleteAuthor(id), () => {
          if (filters.author === id) {
            setFilters((previous) => ({ ...previous, author: '' }));
            setPage(1);
          }
        })} />
      <BookForm key={editing?.id ?? `new-${formKey}`} book={editing} authors={authors ?? []} busy={busy}
        onSubmit={submitBook} onCancel={() => { setEditing(null); setSaveError(''); }} />
      <section>
        <h2>Books</h2>
        <Filters filters={filters} authors={authors ?? []} onChange={(update) => {
          setFilters(update);
          setPage(1);
        }} />
        {listError && <p role="alert">{listError}</p>}
        {!listError && books === null && <p role="status">Loading books…</p>}
        {books?.length === 0 && <p>No matching books.</p>}
        {books?.length > 0 && (
          <ul className="book-list">
            {books.map((book) => (
              <BookRow key={book.id} book={book} locked={busy || editing !== null}
                onEdit={(selected) => { setEditing(selected); setSaveError(''); }}
                onPatch={(id, fields) => makeChange(() => editBook(id, fields))}
                onDelete={(id) => makeChange(() => deleteBook(id))} />
            ))}
          </ul>
        )}
        <div className="actions" aria-label="Book pagination">
          <button type="button" disabled={page === 1 || books === null}
            onClick={() => setPage((previous) => previous - 1)}>Previous</button>
          <span>Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</span>
          <button type="button" disabled={page * pageSize >= total || books === null}
            onClick={() => setPage((previous) => previous + 1)}>Next</button>
        </div>
      </section>
    </main>
  );
}
