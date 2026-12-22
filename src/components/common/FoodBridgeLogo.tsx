import React from 'react';

interface FoodBridgeLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const FoodBridgeLogo: React.FC<FoodBridgeLogoProps> = ({
  size = 'md',
  showText = true,
}) => {
  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
  }[size];

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  }[size];

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSizes} rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] flex items-center justify-center shadow-xs`}
      >
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-3/4 h-3/4"
          aria-hidden="true"
        >
          {/* Green Heart */}
          <path
            d="M20 34.5C20 34.5 6 25.6 6 15.2C6 10.6 9.6 7 14.1 7C16.8 7 19.1 8.3 20 10.3C20.9 8.3 23.2 7 25.9 7C30.4 7 34 10.6 34 15.2C34 25.6 20 34.5 20 34.5Z"
            fill="#168A36"
          />
          {/* Fork (left) */}
          <path
            d="M15.5 13V17.5M14 13V16.5C14 17.3 14.7 18 15.5 18C16.3 18 17 17.3 17 16.5V13M15.5 18V26.5"
            stroke="#FFFFFF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Spoon (right) */}
          <path
            d="M24.5 18.2C25.6 18.2 26.5 17 26.5 15.5C26.5 14 25.6 12.8 24.5 12.8C23.4 12.8 22.5 14 22.5 15.5C22.5 17 23.4 18.2 24.5 18.2ZM24.5 18.2V26.5"
            stroke="#FFFFFF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {showText && (
        <span className={`${textSizes} font-bold tracking-tight`}>
          <span className="text-[#17231B]">Food</span>
          <span className="text-[#168A36]">Bridge</span>
        </span>
      )}
    </div>
  );
};
