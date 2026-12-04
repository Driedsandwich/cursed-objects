import React, { useState, useRef } from 'react';
import type { UserItem } from '../../../../src/core/types';
import type { Room } from '../../lib/storage';

interface AddItemFormProps {
  onAdd: (item: UserItem, room: Room) => void;
}

const ROOMS: Room[] = ['Nursery', 'Bedroom', 'Living Room', 'Kitchen', 'Garage'];

let counter = 0;

export function AddItemForm({ onAdd }: AddItemFormProps) {
  const [name, setName] = useState('');
  const [room, setRoom] = useState<Room>('Living Room');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Item name is required.');
      inputRef.current?.focus();
      return;
    }
    setError('');
    const item: UserItem = {
      id: `item-${Date.now()}-${counter++}`,
      name: trimmed,
      category: 'general',
    };
    onAdd(item, room);
    setName('');
    inputRef.current?.focus();
  }

  return (
    <form className="form add-item-form" onSubmit={handleSubmit} aria-label="Add item">
      <h3 className="form__heading">Add item</h3>
      <div className="form__field">
        <label htmlFor="item-name" className="form__label">Item name</label>
        <input
          ref={inputRef}
          id="item-name"
          type="text"
          className="form__input"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. portable space heater"
          aria-describedby={error ? 'item-name-error' : undefined}
        />
        {error && (
          <p id="item-name-error" className="form__error" role="alert">{error}</p>
        )}
      </div>
      <div className="form__field">
        <label htmlFor="item-room" className="form__label">Room</label>
        <select
          id="item-room"
          className="form__select"
          value={room}
          onChange={e => setRoom(e.target.value as Room)}
        >
          {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <button type="submit" className="btn btn-primary">Add item</button>
    </form>
  );
}
