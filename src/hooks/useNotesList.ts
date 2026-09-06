import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import type { NoteListItem } from '../types/notes';

export function useNotesList() {
  const navigate = useNavigate();
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const response = await api.notes.list();
      setNotes(response.data || []);
      setError(null);
    } catch (err) {
      console.error('Failed to load notes', err);
      setError('Could not load notes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const createNote = useCallback(async () => {
    if (creating) return;
    setCreating(true);
    try {
      const response = await api.notes.create();
      const created = response.data as NoteListItem;
      setNotes((current) => [created, ...current]);
      navigate(`/notes/${created.id}`);
    } catch (err) {
      console.error('Failed to create note', err);
      setError('Could not create a note.');
    } finally {
      setCreating(false);
    }
  }, [creating, navigate]);

  const patchNote = useCallback((id: string, patch: Partial<NoteListItem>) => {
    setNotes((current) => current.map((note) => (note.id === id ? { ...note, ...patch } : note)));
  }, []);

  const removeNote = useCallback((id: string) => {
    setNotes((current) => current.filter((note) => note.id !== id));
  }, []);

  return { notes, loading, creating, error, createNote, patchNote, removeNote, reload, setNotes };
}
