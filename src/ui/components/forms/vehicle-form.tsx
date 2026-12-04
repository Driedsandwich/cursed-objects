import React, { useState, useRef } from 'react';
import type { UserItem } from '../../../../src/core/types';
import type { Room } from '../../lib/storage';

interface VehicleFormProps {
  onAdd: (item: UserItem, room: Room) => void;
}

const ROOMS: Room[] = ['Nursery', 'Bedroom', 'Living Room', 'Kitchen', 'Garage'];

let vehicleCounter = 0;

export function VehicleForm({ onAdd }: VehicleFormProps) {
  const [year, setYear] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [room, setRoom] = useState<Room>('Garage');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const yearRef = useRef<HTMLInputElement>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    const yearNum = parseInt(year, 10);

    if (!year || isNaN(yearNum) || yearNum < 1900 || yearNum > new Date().getFullYear() + 2) {
      newErrors['year'] = 'Enter a valid 4-digit year.';
    }
    if (!make.trim()) newErrors['make'] = 'Make is required.';
    if (!model.trim()) newErrors['model'] = 'Model is required.';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      yearRef.current?.focus();
      return;
    }

    setErrors({});
    const item: UserItem = {
      id: `vehicle-${Date.now()}-${vehicleCounter++}`,
      name: `${year} ${make.trim()} ${model.trim()}`,
      category: 'vehicle',
      make: make.trim().toUpperCase(),
      model: model.trim().toUpperCase(),
      year: yearNum,
    };
    onAdd(item, room);
    setYear('');
    setMake('');
    setModel('');
    yearRef.current?.focus();
  }

  return (
    <form className="form vehicle-form" onSubmit={handleSubmit} aria-label="Add vehicle">
      <h3 className="form__heading">Add vehicle</h3>
      <div className="form__field">
        <label htmlFor="vehicle-year" className="form__label">Year</label>
        <input
          ref={yearRef}
          id="vehicle-year"
          type="number"
          className="form__input"
          value={year}
          onChange={e => setYear(e.target.value)}
          placeholder="e.g. 2018"
          min={1900}
          max={new Date().getFullYear() + 2}
        />
        {errors['year'] && <p className="form__error" role="alert">{errors['year']}</p>}
      </div>
      <div className="form__field">
        <label htmlFor="vehicle-make" className="form__label">Make</label>
        <input
          id="vehicle-make"
          type="text"
          className="form__input"
          value={make}
          onChange={e => setMake(e.target.value)}
          placeholder="Make, as on your registration"
        />
        {errors['make'] && <p className="form__error" role="alert">{errors['make']}</p>}
      </div>
      <div className="form__field">
        <label htmlFor="vehicle-model" className="form__label">Model</label>
        <input
          id="vehicle-model"
          type="text"
          className="form__input"
          value={model}
          onChange={e => setModel(e.target.value)}
          placeholder="Model, as on your registration"
        />
        {errors['model'] && <p className="form__error" role="alert">{errors['model']}</p>}
      </div>
      <div className="form__field">
        <label htmlFor="vehicle-room" className="form__label">Location</label>
        <select
          id="vehicle-room"
          className="form__select"
          value={room}
          onChange={e => setRoom(e.target.value as Room)}
        >
          {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <button type="submit" className="btn btn-primary">Add vehicle</button>
    </form>
  );
}
