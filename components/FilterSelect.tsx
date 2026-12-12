"use client";

import { useId } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type Option<T> = { value: T; label: string };

export function FilterSelect<T extends string | number>({
  label, value, options, onChange, inline,
}: {
  inline?: boolean;
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <Field className={inline ? "w-auto flex-row items-center" : "min-w-0"}>
      <FieldLabel htmlFor={id} className="whitespace-nowrap text-sm">{label}</FieldLabel>
      <Select
        items={options}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger id={id} aria-label={label} className="w-full data-[size=default]:h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((item) => (
            <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
