import React, { useState, useRef } from 'react';
import type { UserItem } from '../../../../src/core/types';
import type { Room } from '../../lib/storage';
import { readCsv } from '../../../../src/data/parse-csv';

interface CsvUploadProps {
  onAdd: (items: UserItem[], room: Room) => void;
}

const ROOMS: Room[] = ['Nursery', 'Bedroom', 'Living Room', 'Kitchen', 'Garage'];

let csvCounter = 0;

export function CsvUpload({ onAdd }: CsvUploadProps) {
  const [room, setRoom] = useState<Room>('Living Room');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setStatus('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result;
      if (typeof text !== 'string') {
        setError('Could not read file.');
        return;
      }
      const { items: read, skipped } = readCsv(text);
      const items = read.map(item => ({
        ...item,
        id: `csv-${Date.now()}-${csvCounter++}`,
      }));
      if (items.length === 0) {
        setError('No items found. Make sure the CSV has an item_name column.');
        return;
      }
      onAdd(items, room);
      setStatus(`Added ${items.length} item(s) from CSV.${skipped > 0 ? ` ${skipped} row(s) without a name were not added.` : ''}`);
      if (inputRef.current) inputRef.current.value = '';
    };
    reader.readAsText(file);
  }

  return (
    <form className="form csv-upload-form" aria-label="Upload order history CSV">
      <h2 className="form__heading">Upload order history</h2>
      <div className="form__field">
        <label htmlFor="csv-room" className="form__label">Assign room</label>
        <select
          id="csv-room"
          className="form__select"
          value={room}
          onChange={e => setRoom(e.target.value as Room)}
        >
          {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <div className="form__field">
        <label htmlFor="csv-file" className="form__label">CSV file (must have item_name column)</label>
        <input
          ref={inputRef}
          id="csv-file"
          type="file"
          accept=".csv"
          className="form__input"
          onChange={handleFile}
        />
      </div>
      {error && <p className="form__error" role="alert">{error}</p>}
      {status && <p className="form__success" role="status">{status}</p>}
    </form>
  );
}
