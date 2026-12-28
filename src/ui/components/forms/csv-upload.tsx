import React, { useState, useRef, useLayoutEffect } from 'react';
import type { UserItem } from '../../../../src/core/types';
import type { Room } from '../../lib/storage';
import { previewCsv, type CsvChoices, type CsvRead } from '../../../../src/data/parse-csv';

interface CsvUploadProps {
  resetCount: number;
  onAdd: (items: UserItem[], room: Room) => void;
}

const ROOMS: Room[] = ['Nursery', 'Bedroom', 'Living Room', 'Kitchen', 'Garage'];
const READINGS = [['quoted', 'with quotes'], ['recovered', 'line by line']] as const;

let csvCounter = 0;

export function CsvUpload({ resetCount, onAdd }: CsvUploadProps) {
  const [room, setRoom] = useState<Room>('Living Room');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [choices, setChoices] = useState<CsvChoices | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const readerRef = useRef<FileReader | null>(null);

  useLayoutEffect(() => {
    readerRef.current = null;
    setChoices(null);
    if (inputRef.current) inputRef.current.value = '';
  }, [resetCount]);

  function addRead({ items: read, skipped }: CsvRead) {
    setChoices(null);
    if (inputRef.current) inputRef.current.value = '';
    if (read.length === 0) {
      setError('No items found. Make sure the CSV has an item_name column.');
      return;
    }
    const items = read.map(item => ({
      ...item,
      id: `csv-${Date.now()}-${csvCounter++}`,
    }));
    onAdd(items, room);
    setStatus(`Added ${items.length} item(s) from CSV.${skipped > 0 ? ` ${skipped} row(s) without a name were not added.` : ''}`);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setStatus('');
    setChoices(null);

    const reader = new FileReader();
    readerRef.current = reader;
    reader.onloadend = () => {
      const input = inputRef.current;
      if (!input || reader !== readerRef.current) return;
      readerRef.current = null;
      if (typeof reader.result !== 'string') {
        input.value = '';
        setError('Could not read file.');
        return;
      }
      const result = previewCsv(reader.result);
      if ('items' in result) addRead(result);
      else setChoices(result);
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
      {choices && (
        <>
          <p className="form__note" role="status">This CSV can be read two ways. Choose one.</p>
          {READINGS.map(([key, label]) => {
            const reading = choices[key];
            const count = reading.items.length;
            return (
              <div key={key} className="form__field">
                <button type="button" className="btn btn-secondary" onClick={() => {
                  addRead(reading);
                  inputRef.current?.focus();
                }}>
                  Read as {count} {count === 1 ? 'item' : 'items'} ({label})
                </button>
                {count > 0 && (
                  <ul className="csv-upload__names" aria-label={`Item names (${label})`} tabIndex={0}>
                    {reading.items.map(item => <li key={item.id}>{item.name}</li>)}
                  </ul>
                )}
                {reading.skipped > 0 && <small>Rows without a name: {reading.skipped}</small>}
              </div>
            );
          })}
        </>
      )}
      {error && <p className="form__error" role="alert">{error}</p>}
      {status && <p className="form__success" role="status">{status}</p>}
    </form>
  );
}
