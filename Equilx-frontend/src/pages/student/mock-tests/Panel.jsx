

export function Panel({ children, className = "" }) {
  return (
    <section
      className={`rounded-2xl border border-[#E8EAF0] bg-white p-4 text-[#252333] shadow-[0_3px_14px_rgba(20,20,40,0.035)] transition-colors dark:border-[#393440] dark:bg-[#211e27] dark:text-white sm:p-5 ${className}`}
    >
      {children}
    </section>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

