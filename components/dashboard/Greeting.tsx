type GreetingProps = {
  name: string;
  salutation?: string;
};

export function Greeting({ name, salutation = "Bonjour" }: GreetingProps) {
  return (
    <h1 className="animate-fade-up text-[2.5rem] font-extrabold leading-[1.05] tracking-tight text-white motion-reduce:animate-none sm:text-5xl xl:text-[3.75rem]">
      {salutation},
      <br />
      {/* French typography: narrow no-break space before "!" */}
      <span className="text-brand">{name}&#8239;!</span>
    </h1>
  );
}
