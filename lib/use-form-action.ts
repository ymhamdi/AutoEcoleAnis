import { startTransition, useActionState, type FormEvent } from "react";

/**
 * useActionState driven from onSubmit instead of <form action>, so React does
 * not reset the form after the action: typed values survive validation errors.
 * Pair it with method="post" on the <form> so a pre-hydration submit never
 * puts field values in the URL.
 */
export function useFormAction<State>(
  action: (state: Awaited<State>, payload: FormData) => State | Promise<State>,
  initialState: Awaited<State>,
) {
  const [state, dispatch, pending] = useActionState(action, initialState);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  };

  return [state, onSubmit, pending] as const;
}
