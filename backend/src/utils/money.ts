/**
 * Safe money operations to prevent floating point errors
 * All amounts stored and calculated in cents (integer)
 */

export interface Money {
    cents: number;
    display: string;
}

/**
 * Convert dollar amount to Money object
 */
export function fromDollars(dollars: number): Money {
    const cents = Math.round(dollars * 100);
    return {
        cents,
        display: formatCents(cents),
    };
}

/**
 * Convert string amount (from database decimal) to Money
 */
export function fromDecimalString(decimalStr: string | null): Money {
    if (!decimalStr) {
        return { cents: 0, display: '$0.00' };
    }
    const dollars = parseFloat(decimalStr);
    return fromDollars(dollars);
}

/**
 * Convert cents to dollars (for database storage)
 */
export function toDollars(cents: number): number {
    return cents / 100;
}

/**
 * Convert cents to decimal string (for database storage)
 */
export function toDecimalString(cents: number): string {
    return (cents / 100).toFixed(2);
}

/**
 * Create Money from cents
 */
export function fromCents(cents: number): Money {
    return {
        cents,
        display: formatCents(cents),
    };
}

/**
 * Add two Money values
 */
export function add(a: Money, b: Money): Money {
    const cents = a.cents + b.cents;
    return fromCents(cents);
}

/**
 * Subtract b from a
 */
export function subtract(a: Money, b: Money): Money {
    const cents = a.cents - b.cents;
    return fromCents(cents);
}

/**
 * Divide amount equally among divisor, handling remainders
 * Returns array of Money values that sum exactly to original
 */
export function divideEqually(amount: Money, divisor: number): Money[] {
    if (divisor <= 0) {
        throw new Error('Divisor must be positive');
    }

    const baseAmount = Math.floor(amount.cents / divisor);
    const remainder = amount.cents % divisor;

    const result: Money[] = [];

    for (let i = 0; i < divisor; i++) {
        // Distribute remainder cents to first N people
        const cents = baseAmount + (i < remainder ? 1 : 0);
        result.push(fromCents(cents));
    }

    return result;
}

/**
 * Multiply Money by a factor
 */
export function multiply(amount: Money, factor: number): Money {
    const cents = Math.round(amount.cents * factor);
    return fromCents(cents);
}

/**
 * Check if two Money values are equal
 */
export function equals(a: Money, b: Money): boolean {
    return a.cents === b.cents;
}

/**
 * Check if amounts sum to expected total
 */
export function validateSum(amounts: Money[], expectedTotal: Money): boolean {
    const sum = amounts.reduce((acc, m) => acc + m.cents, 0);
    return sum === expectedTotal.cents;
}

/**
 * Format cents as currency display string
 */
function formatCents(cents: number): string {
    const isNegative = cents < 0;
    const absoluteCents = Math.abs(cents);
    const dollars = Math.floor(absoluteCents / 100);
    const remainingCents = absoluteCents % 100;

    const formatted = `$${dollars.toLocaleString()}.${remainingCents.toString().padStart(2, '0')}`;
    return isNegative ? `-${formatted}` : formatted;
}

/**
 * Parse currency string to Money
 */
export function parse(currencyString: string): Money {
    // Remove $ and commas, handle negative
    const cleaned = currencyString.replace(/[$,]/g, '').trim();
    const dollars = parseFloat(cleaned);

    if (isNaN(dollars)) {
        throw new Error(`Invalid currency string: ${currencyString}`);
    }

    return fromDollars(dollars);
}
