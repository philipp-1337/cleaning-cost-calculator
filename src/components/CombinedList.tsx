import { useState } from 'react';
import Spinner from '../Spinner';
import { Trash2, Pencil } from 'lucide-react';
import type { Entry, NewEntry, Payment, Expense } from '../types';
import EditEntryModal from './EditEntryModal';
import Modal from './Modal';
import ConfirmDialog from './ConfirmDialog';
import { useToast } from '../hooks/useToast';
import { formatDate, formatHours, formatCurrency } from '../utils/formatters';

interface CombinedListProps {
  entries: Entry[];
  payments: Payment[];
  expenses: Expense[];
  onDeleteEntry: (id: string | number) => Promise<void>;
  onUpdateEntry: (id: string | number, entry: NewEntry) => Promise<void>;
  onDeletePayment: (id: string | number) => Promise<void>;
  onUpdatePayment: (id: string | number, payment: Payment) => Promise<void>;
  onDeleteExpense: (id: string | number) => Promise<void>;
  onUpdateExpense: (id: string | number, expense: Partial<Expense>) => Promise<void>;
}

type ItemType = 'entry' | 'payment' | 'expense';

const DELETE_COPY: Record<ItemType, { title: string; message: string }> = {
  entry: { title: 'Eintrag löschen', message: 'Möchten Sie diesen Einsatz wirklich löschen? Das kann nicht rückgängig gemacht werden.' },
  payment: { title: 'Zahlung löschen', message: 'Möchten Sie diese Zahlung wirklich löschen? Das kann nicht rückgängig gemacht werden.' },
  expense: { title: 'Auslage löschen', message: 'Möchten Sie diese Auslage wirklich löschen? Das kann nicht rückgängig gemacht werden.' },
};

function mapCombined(entries: Entry[], payments: Payment[], expenses: Expense[]) {
  return [
    ...entries.map(e => ({ ...e, type: 'entry' as const })),
    ...payments.map(p => ({ ...p, type: 'payment' as const })),
    ...expenses.map(x => ({ ...x, type: 'expense' as const })),
  ].sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    if (dateA !== dateB) {
      return dateB - dateA;
    }
    // Reihenfolge: Zahlungen, Auslagen, Einträge
    const typeOrder = { payment: 0, expense: 1, entry: 2 };
    return typeOrder[a.type] - typeOrder[b.type];
  });
}

export default function CombinedList({
  entries,
  payments,
  expenses,
  onDeleteEntry,
  onUpdateEntry,
  onDeletePayment,
  onUpdatePayment,
  onDeleteExpense,
  onUpdateExpense,
}: CombinedListProps) {
  const { showError } = useToast();
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [savingExpense, setSavingExpense] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ type: ItemType; id: string | number } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const combined = mapCombined(entries, payments, expenses);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      if (pendingDelete.type === 'entry') await onDeleteEntry(pendingDelete.id);
      else if (pendingDelete.type === 'payment') await onDeletePayment(pendingDelete.id);
      else await onDeleteExpense(pendingDelete.id);
      setPendingDelete(null);
    } catch {
      showError('Fehler beim Löschen!');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveEdit = async (entry: NewEntry) => {
    if (!editingEntry) return;
    try {
      await onUpdateEntry(editingEntry.id, entry);
      setEditingEntry(null);
    } catch {
      showError('Fehler beim Speichern!');
    }
  };

  const handleSaveEditPayment = async (payment: Payment) => {
    if (!editingPayment) return;
    setSavingPayment(true);
    try {
      await onUpdatePayment(editingPayment.id, payment);
      setEditingPayment(null);
    } catch {
      showError('Fehler beim Speichern!');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleSaveEditExpense = async () => {
    if (!editingExpense) return;
    setSavingExpense(true);
    try {
      await onUpdateExpense(editingExpense.id, editingExpense);
      setEditingExpense(null);
    } catch {
      showError('Fehler beim Speichern!');
    } finally {
      setSavingExpense(false);
    }
  };

  function ItemRow({ item }: { item: (Entry & { type: 'entry' }) | (Payment & { type: 'payment' }) | (Expense & { type: 'expense' }) }) {
    const isEntry = item.type === 'entry';
    const isPayment = item.type === 'payment';
    const isExpense = item.type === 'expense';
    return (
      <div
        key={item.id}
        className={`flex items-center justify-between border-b border-gray-200 dark:border-gray-700 px-1 py-2 ${
          isPayment ? 'bg-green-50 dark:bg-green-950' : isExpense ? 'bg-blue-50 dark:bg-blue-950' : ''
        }`}
        style={{ gap: 8 }}
      >
        <div className="flex-1 min-w-0">
          <p className="font-medium text-gray-800 dark:text-gray-100 text-xs">{formatDate(item.date)}</p>
          {isEntry ? (
            <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
              {item.persons} Person{item.persons > 1 ? 'en' : ''} × {formatHours(item.hours, item.minutes)}
            </p>
          ) : isPayment ? (
            <p className="text-xs text-gray-600 dark:text-gray-400">Zahlung geleistet</p>
          ) : (
            <p className="text-xs text-blue-700 dark:text-blue-400 truncate">
              {item.description}{item.buyer ? ` • ${item.buyer}` : ""}
            </p>
          )}
        </div>
        <div className="text-right flex items-center gap-1">
          {isEntry ? (
            <span className="font-bold text-gray-800 dark:text-gray-100 text-xs">{formatCurrency(item.cost)}</span>
          ) : isPayment ? (
            <span className="font-bold text-green-600 dark:text-green-400 text-xs">+{formatCurrency(item.amount)}</span>
          ) : (
            <span className="font-bold text-blue-700 dark:text-blue-400 text-xs">{formatCurrency(item.amount)}</span>
          )}
          <button
            onClick={() => isEntry ? setEditingEntry(item as Entry) : isPayment ? setEditingPayment(item as Payment) : setEditingExpense(item as Expense)}
            className="min-h-11 min-w-11 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition flex items-center justify-center gap-1 cursor-pointer"
            title="Bearbeiten"
            aria-label="Bearbeiten"
          >
            <Pencil size={18} />
            <span className="hidden sm:inline">Bearbeiten</span>
          </button>
          <button
            onClick={() => setPendingDelete({ type: item.type, id: item.id })}
            className="min-h-11 min-w-11 text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition flex items-center justify-center gap-1 cursor-pointer"
            title="Löschen"
            aria-label="Löschen"
          >
            <Trash2 size={18} />
            <span className="hidden sm:inline">Löschen</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {combined.map(item => (
        <ItemRow key={item.id} item={item} />
      ))}

      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          onSave={handleSaveEdit}
          onClose={() => setEditingEntry(null)}
        />
      )}

      {editingExpense && (
        <Modal titleId="edit-expense-title" title="Auslage bearbeiten" onClose={() => setEditingExpense(null)}>
          <form
            onSubmit={async e => {
              e.preventDefault();
              await handleSaveEditExpense();
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Datum</label>
              <input
                type="date"
                value={editingExpense.date}
                onChange={e => setEditingExpense({ ...editingExpense, date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={savingExpense}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Beschreibung</label>
              <input
                type="text"
                value={editingExpense.description}
                onChange={e => setEditingExpense({ ...editingExpense, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Beschreibung"
                disabled={savingExpense}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Betrag (€)</label>
              <input
                type="number"
                step="0.01"
                value={editingExpense.amount}
                onChange={e => setEditingExpense({ ...editingExpense, amount: parseFloat(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Betrag (€)"
                disabled={savingExpense}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Käufer/in (optional)</label>
              <input
                type="text"
                value={editingExpense.buyer ?? ""}
                onChange={e => setEditingExpense({ ...editingExpense, buyer: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Käufer/in (optional)"
                disabled={savingExpense}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className="px-4 min-h-11 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 rounded-lg cursor-pointer"
                disabled={savingExpense}
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="px-4 min-h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer disabled:opacity-50"
                disabled={savingExpense}
              >
                {savingExpense ? 'Speichern...' : 'Speichern'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editingPayment && (
        <Modal titleId="edit-payment-title" title="Zahlung bearbeiten" onClose={() => setEditingPayment(null)}>
          <form
            onSubmit={e => {
              e.preventDefault();
              handleSaveEditPayment(editingPayment);
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Datum</label>
              <input
                type="date"
                value={editingPayment.date}
                onChange={e => setEditingPayment({ ...editingPayment, date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                disabled={savingPayment}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Betrag (€)</label>
              <input
                type="number"
                step="0.01"
                value={editingPayment.amount}
                onChange={e => setEditingPayment({ ...editingPayment, amount: parseFloat(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="Betrag (€)"
                disabled={savingPayment}
              />
            </div>
            {savingPayment && (
              <div className="flex justify-center py-2">
                <Spinner />
              </div>
            )}
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                className="px-4 min-h-11 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 rounded-lg cursor-pointer"
                disabled={savingPayment}
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="px-4 min-h-11 bg-green-700 hover:bg-green-800 text-white rounded-lg cursor-pointer disabled:opacity-50"
                disabled={savingPayment}
              >
                {savingPayment ? 'Speichern...' : 'Speichern'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={DELETE_COPY[pendingDelete.type].title}
          message={DELETE_COPY[pendingDelete.type].message}
          confirmLabel={isDeleting ? 'Löschen...' : 'Löschen'}
          confirming={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </>
  );
}
