import { useState } from 'react';
import type { Entry, Payment, Expense, ImportData } from '../types';
import { saveEntryToFirestore, savePaymentToFirestore, saveExpenseToFirestore } from '../services/firestoreService';
import { calculateTotalHours, calculateCost } from '../utils/calculations';
import { useToast } from './useToast';

export function useImportExport(
  entries: Entry[],
  payments: Payment[],
  expenses: Expense[]
) {
  const [dragActive, setDragActive] = useState(false);
  const { showError, showSuccess } = useToast();

  const handleImport = async (file: File) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      let data: ImportData;
      try {
        data = JSON.parse(e.target?.result as string);
      } catch {
        showError('Ungültige JSON-Datei!');
        return;
      }

      // Firestore's realtime subscriptions (useEntries/usePayments/useExpenses)
      // pick up every write below on their own, so writes fire in parallel
      // and the UI never needs a full page reload to reflect the import.
      const entryWrites = Array.isArray(data.entries)
        ? data.entries.map(entry => {
          const totalHours = calculateTotalHours(entry.hours, entry.minutes);
          const cost = calculateCost(entry.persons, totalHours);
          return saveEntryToFirestore({
            date: entry.date,
            persons: entry.persons,
            hours: entry.hours,
            minutes: entry.minutes,
            totalHours,
            cost
          });
        })
        : [];

      const paymentWrites = Array.isArray(data.payments)
        ? data.payments.map(payment =>
          savePaymentToFirestore({ date: payment.date, amount: payment.amount })
        )
        : [];

      const expenseWrites = Array.isArray(data.expenses)
        ? data.expenses.map(expense =>
          saveExpenseToFirestore({
            date: expense.date,
            description: expense.description,
            amount: expense.amount,
            buyer: expense.buyer
          })
        )
        : [];

      const results = await Promise.allSettled([...entryWrites, ...paymentWrites, ...expenseWrites]);
      const failedCount = results.filter(r => r.status === 'rejected').length;

      if (failedCount > 0) {
        results.forEach(r => {
          if (r.status === 'rejected') console.error('Fehler beim Importieren eines Eintrags:', r.reason);
        });
        showError(
          results.length === failedCount
            ? 'Import fehlgeschlagen!'
            : `${failedCount} von ${results.length} Einträgen konnten nicht importiert werden.`
        );
      }
      if (failedCount < results.length) {
        showSuccess('Import erfolgreich abgeschlossen.');
      }
    };

    reader.readAsText(file);
  };

  const handleExport = () => {
    const exportData: ImportData = {
      entries,
      payments,
      expenses,
      exportDate: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cleaning-data-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Neue Exportfunktion für menschenlesbaren Text
  const handleHumanExport = () => {
    let text = `Reinigungs- und Zahlungsübersicht\n\n`;
    if (entries.length === 0 && payments.length === 0 && expenses.length === 0) {
      text += 'Es wurden keine Reinigungseinträge, Zahlungen oder Auslagen gefunden.\n';
    } else {
      // Kombiniere alle Einträge, Zahlungen und Auslagen nach Datum
      type CombinedItem =
        | { type: 'entry'; date: string; entry: Entry }
        | { type: 'payment'; date: string; payment: Payment }
        | { type: 'expense'; date: string; expense: Expense };
      const combined: CombinedItem[] = [];
      entries.forEach(entry => {
        combined.push({
          type: 'entry',
          date: entry.date,
          entry
        });
      });
      payments.forEach(payment => {
        combined.push({
          type: 'payment',
          date: payment.date,
          payment
        });
      });
      expenses.forEach(expense => {
        combined.push({
          type: 'expense',
          date: expense.date,
          expense
        });
      });
      // Sortiere nach Datum, Einträge zuerst falls gleiches Datum, dann Zahlungen, dann Auslagen
      combined.sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        if (dateA !== dateB) return dateA - dateB;
        if (a.type === b.type) return 0;
        if (a.type === 'entry') return -1;
        if (a.type === 'payment' && b.type === 'expense') return -1;
        return 1;
      });

      let saldo = 0;
      let gesamtKosten = 0;
      let gesamtZahlungen = 0;
      let gesamtAuslagen = 0;
      text += `Chronologische Übersicht:\n\n`;
      combined.forEach(item => {
        const date = new Date(item.date).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });
        if (item.type === 'entry') {
          const entry = item.entry;
          const stunden = entry.hours;
          const minuten = entry.minutes;
          const personen = entry.persons;
          gesamtKosten += entry.cost;
          saldo -= entry.cost;
          text += `Am ${date} wurde die Reinigung von ${personen} Person${personen === 1 ? '' : 'en'} für ${stunden} Stunde${stunden === 1 ? '' : 'n'}${minuten > 0 ? ` und ${minuten} Minute${minuten === 1 ? '' : 'n'}` : ''} durchgeführt. Die Kosten betrugen ${entry.cost.toFixed(2)} €.\n`;
        } else if (item.type === 'payment') {
          const payment = item.payment;
          gesamtZahlungen += payment.amount;
          saldo += payment.amount;
          text += `Am ${date} wurde eine Zahlung in Höhe von ${payment.amount.toFixed(2)} € geleistet.\n`;
          text += `Der Saldo betrug ${saldo.toFixed(2)} €`;
          if (saldo > 0) {
            text += ' (Guthaben)';
          }
          text += `.\n`;
        } else if (item.type === 'expense') {
          const expense = item.expense;
          gesamtAuslagen += expense.amount;
          saldo -= expense.amount;
          text += `Am ${date} wurde eine Ausgabe in Höhe von ${expense.amount.toFixed(2)} € für "${expense.description}"${expense.buyer ? ` (Käufer: ${expense.buyer})` : ""} erfasst.\n`;
        }
      });
      text += `\nGesamtkosten: ${gesamtKosten.toFixed(2)} €\n`;
      text += `Gesamte Zahlungen: ${gesamtZahlungen.toFixed(2)} €\n`;
      text += `Gesamtauslagen: ${gesamtAuslagen.toFixed(2)} €\n`;
      text += `Endsaldo: ${saldo.toFixed(2)} €\n`;
    }
    text += `\nFreundliche Grüße!`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reinigungsbericht-${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleImport(e.dataTransfer.files[0]);
    }
  };

  return {
    dragActive,
    handleImport,
    handleExport,
    handleHumanExport,
    handleDragOver,
    handleDragLeave,
    handleDrop
  };
}
