import { genres } from './genres.js';

export default function Filters({ filters, authors, onChange }) {
  function update(event) {
    const { name, value } = event.target;
    onChange((previous) => ({ ...previous, [name]: value }));
  }

  return (
    <div className="filters">
      <label>
        Search
        <input name="q" type="search" value={filters.q} onChange={update} placeholder="Book title" />
      </label>
      <label>
        Genre
        <select name="genre" value={filters.genre} onChange={update}>
          <option value="">All genres</option>
          {genres.map((genre) => <option key={genre}>{genre}</option>)}
        </select>
      </label>
      <label>
        Status
        <select name="read" value={filters.read} onChange={update}>
          <option value="">All books</option>
          <option value="true">Read</option>
          <option value="false">Unread</option>
        </select>
      </label>
      <label>
        Author
        <select name="author" value={filters.author} onChange={update}>
          <option value="">All authors</option>
          {authors.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}
        </select>
      </label>
      <label>
        Tag
        <input name="tag" value={filters.tag} onChange={update} />
      </label>
      <label>
        Sort
        <select name="sort" value={filters.sort} onChange={update}>
          <option value="">Date added</option>
          <option value="title">Title</option>
          <option value="year">Year</option>
          <option value="rating">Rating</option>
        </select>
      </label>
      <label>
        Direction
        <select name="order" value={filters.order} onChange={update}>
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </label>
    </div>
  );
}
