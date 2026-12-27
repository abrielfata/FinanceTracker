import React, { forwardRef } from 'react';

interface AnimatedCheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  id?: string;
}

const AnimatedCheckbox = forwardRef<HTMLInputElement, AnimatedCheckboxProps>(
  ({ label, id, className = '', ...props }, ref) => (
    <label className={`inline-flex items-center gap-3 cursor-pointer select-none ${className}`} htmlFor={id}>
      <input type="checkbox" id={id} ref={ref} {...props} />
      {label && (
        <span className="text-body-sm font-medium text-on-surface select-none">
          {label}
        </span>
      )}
    </label>
  )
);

AnimatedCheckbox.displayName = 'AnimatedCheckbox';

export default AnimatedCheckbox;
