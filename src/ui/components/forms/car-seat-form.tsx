import React, { useState, useRef } from 'react';
import type { UserItem } from '../../../../src/core/types';
import type { Room } from '../../lib/storage';
import { NHTSA_RECALLS_URL } from '../../lib/official-pages';

interface CarSeatFormProps {
  onAdd: (item: UserItem, room: Room) => void;
}

const ROOMS: Room[] = ['Nursery', 'Bedroom', 'Living Room', 'Kitchen', 'Garage'];

let carSeatCounter = 0;

export function CarSeatForm({ onAdd }: CarSeatFormProps) {
  const [model, setModel] = useState('');
  const [date, setDate] = useState('');
  const [room, setRoom] = useState<Room>('Nursery');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const modelRef = useRef<HTMLInputElement>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    if (!model.trim()) newErrors['model'] = 'Model is required.';
    if (!date) newErrors['date'] = 'Manufacture date is required.';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      modelRef.current?.focus();
      return;
    }

    setErrors({});
    const item: UserItem = {
      id: `carseat-${Date.now()}-${carSeatCounter++}`,
      name: `${model.trim()} car seat`,
      category: 'car-seat',
      model: model.trim(),
      manufactureDate: date,
    };
    onAdd(item, room);
    setModel('');
    setDate('');
    modelRef.current?.focus();
  }

  return (
    <form className="form car-seat-form" onSubmit={handleSubmit} aria-label="Add child car seat">
      <h2 className="form__heading">Add child car seat</h2>
      <p className="form__note" id="seat-note">
        This page <strong>cannot check car seats</strong>. Adding one only keeps a reminder.{' '}
        <a href={NHTSA_RECALLS_URL} target="_blank" rel="noopener noreferrer">Check car seats at NHTSA ↗</a>
      </p>
      <div className="form__field">
        <label htmlFor="seat-model" className="form__label">Seat model</label>
        <input
          ref={modelRef}
          id="seat-model"
          aria-describedby="seat-note"
          type="text"
          className="form__input"
          value={model}
          onChange={e => setModel(e.target.value)}
          placeholder="e.g. rear-facing infant seat"
        />
        {errors['model'] && <p className="form__error" role="alert">{errors['model']}</p>}
      </div>
      <div className="form__field">
        <label htmlFor="seat-date" className="form__label">Manufacture date</label>
        <input
          id="seat-date"
          type="date"
          className="form__input"
          value={date}
          onChange={e => setDate(e.target.value)}
        />
        {errors['date'] && <p className="form__error" role="alert">{errors['date']}</p>}
      </div>
      <div className="form__field">
        <label htmlFor="seat-room" className="form__label">Location</label>
        <select
          id="seat-room"
          className="form__select"
          value={room}
          onChange={e => setRoom(e.target.value as Room)}
        >
          {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <button type="submit" className="btn btn-primary">Add car seat</button>
    </form>
  );
}
