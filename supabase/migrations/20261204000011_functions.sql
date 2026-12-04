-- Fixed tax report aggregation. Uses the real transactions schema (amount + type).
CREATE OR REPLACE FUNCTION public.generate_tax_report()
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  report json;
BEGIN
  SELECT json_build_object(
    'totalIncome', COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0),
    'totalExpenses', COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0),
    'totalDeductibles', COALESCE(SUM(CASE WHEN type = 'expense' AND is_deductible THEN amount ELSE 0 END), 0),
    'estimatedTaxSavings', COALESCE(SUM(CASE WHEN type = 'expense' AND is_deductible THEN amount ELSE 0 END), 0) * 0.15,
    'transactionCount', COUNT(*)
  )
  INTO report
  FROM public.transactions
  WHERE user_id = auth.uid();

  RETURN report;
END;
$$;
