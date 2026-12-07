import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => {
  return <div className={`bg-[#1f252f] animate-pulse rounded ${className}`} />;
};
