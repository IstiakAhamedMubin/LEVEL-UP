import * as React from "react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export interface CircularProgressProps {
  value: number; // 0-100
  size?: number;
  thickness?: number;
  color?: string;
  className?: string;
  label?: React.ReactNode;
}

export const CircularProgress: React.FC<CircularProgressProps> = ({
  value = 0,
  size = 80,
  thickness = 8,
  color = "hsl(var(--primary))",
  className,
  label,
}) => {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        className="absolute inset-0"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={thickness}
          strokeLinecap="round"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          style={{
            strokeDasharray: circumference,
            strokeDashoffset: offset,
            transition: "stroke-dashoffset 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
        />
        {value >= 100 && (
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius + thickness / 2 + 2}
            fill="none"
            stroke={color}
            strokeWidth={1}
            strokeOpacity={0.4}
            animate={{ r: radius + thickness / 2 + 8, strokeOpacity: 0 }}
            transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
          />
        )}
      </svg>
      {label !== undefined && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {typeof label === "string" ? (
            <span className="text-xs font-bold text-foreground">{label}</span>
          ) : (
            label
          )}
        </div>
      )}
    </div>
  );
};

export interface ProgressBarProps {
  value: number;
  className?: string;
  color?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ value = 0, className, color }) => (
  <div className={cn("w-full rounded-full border border-border bg-secondary", className)}>
    <div
      className="relative h-2 overflow-hidden rounded-full"
      style={{ height: 8 }}
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`absolute top-0 left-0 h-full rounded-full bg-gradient-to-r from-primary via-secondary to-primary ${color || ""}`}
      />
    </div>
  </div>
);
