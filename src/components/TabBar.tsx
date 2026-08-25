import * as React from "react";

interface TabBarProps {
  tabs: string[];
  activeTab: number;
  onTabChange: (index: number) => void;
}

const TabBar: React.FC<TabBarProps> = ({ tabs, activeTab, onTabChange }: TabBarProps) => {
  return (
    <div className="flex justify-center mb-4 bg-gray-100 dark:bg-gray-800 rounded-lg shadow">
      {tabs.map((tab: string, idx: number) => (
        <button
          key={tab}
          className={
            `flex-1 min-h-11 py-3 px-6 text-base font-medium rounded-t-lg transition-colors duration-200 cursor-pointer ` +
            (activeTab === idx
              ? "bg-white dark:bg-gray-900 text-blue-600 dark:text-blue-400 font-bold shadow"
              : "bg-transparent text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700")
          }
          onClick={() => onTabChange(idx)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
};

export default TabBar;
