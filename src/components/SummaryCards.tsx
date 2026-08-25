import SkeletonLoader from './SkeletonLoader';
import { formatCurrency, getBalanceLabel } from '../utils/formatters';

type SummaryCardsProps = {
  totalCosts: number;
  totalPaid: number;
  balance: number;
  loading: boolean;
  totalExpenses: number;
};

export default function SummaryCards({ 
  totalCosts, 
  totalPaid, 
  balance, 
  loading, 
  totalExpenses 
}: SummaryCardsProps) {
  return (
    <div className="grid md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 flex flex-col items-center justify-center min-h-[90px]">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Auslagen</p>
              {loading ? (
                <SkeletonLoader height="32px" width="60%" />
              ) : (
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {formatCurrency(totalExpenses)}
                </p>
              )}
            </div>
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 flex flex-col items-center justify-center min-h-[90px]">
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Gesamt Kosten</p>
        {loading ? (
          <SkeletonLoader height="32px" width="60%" />
        ) : (
          <p className="text-2xl font-bold text-gray-800 dark:text-gray-100">
            {formatCurrency(totalCosts)}
          </p>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 flex flex-col items-center justify-center min-h-[90px]">
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Bereits gezahlt</p>
        {loading ? (
          <SkeletonLoader height="32px" width="60%" />
        ) : (
          <p className="text-2xl font-bold text-green-600 dark:text-green-400">
            {formatCurrency(totalPaid)}
          </p>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 flex flex-col items-center justify-center min-h-[90px]">
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Saldo</p>
        {loading ? (
          <>
            <SkeletonLoader height="32px" width="60%" />
            <SkeletonLoader height="16px" width="40%" style={{ marginTop: '8px' }} />
          </>
        ) : (
          <>
            <p className={`text-2xl font-bold ${
              balance >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
            }`}>
              {balance >= 0 ? '+' : ''}{formatCurrency(balance)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {getBalanceLabel(balance)}
            </p>
          </>
        )}
      </div>
    </div>
  );
}