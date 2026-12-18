\\ errors.shen — Structured error reports with fix suggestions
\\
\\ Error reports are Shen lists with this shape:
\\   [error-report Code Domain Message Suggestions]
\\
\\ Each suggestion is: [fix Description effort Level confidence Score Edit]
\\ Edit is one of:
\\   [no-edit]                    — manual fix needed
\\   [widen OldWidth NewWidth]    — change container width

\\ --- Ceiling helper (pure Shen — works on any Shen implementation) ---
\\ Only used for positive pixel widths in error messages.

(define witness-ceiling
  X -> (ceiling-walk X 0))

(define ceiling-walk
  X N -> N where (>= N X)
  X N -> (ceiling-walk X (+ N 1)))

\\ --- Construct a layout error report ---

(define make-layout-error
  Text Font MeasuredW AvailW ->
    (let CeilW (witness-ceiling MeasuredW)
      [error-report
        "W0200"
        "layout-proof"
        (cn Text (cn " in " (cn Font (cn " = " (cn (str MeasuredW) (cn "px, container = " (cn (str AvailW) "px")))))))
        [[fix "Add truncate/ellipsis overflow" effort "trivial" confidence 1.0 edit [no-edit]]
         [fix (cn "Widen container to " (cn (str CeilW) "px")) effort "trivial" confidence 0.95
              edit [widen AvailW CeilW]]
         [fix "Use smaller font" effort "small" confidence 0.9 edit [no-edit]]]]))

\\ --- Error report accessors ---

(define error-code
  [error-report Code _ _ _] -> Code)

(define error-message
  [error-report _ _ Message _] -> Message)

(define error-suggestions
  [error-report _ _ _ Suggestions] -> Suggestions)

\\ --- Suggestion accessors ---

(define suggestion-description
  [fix Desc | _] -> Desc)

(define suggestion-edit
  [fix _ effort _ confidence _ edit E] -> E
  _ -> [no-edit])

\\ --- Format a single suggestion as a string ---

(define format-suggestion
  [fix Desc effort Level confidence Score | _] ->
    (cn "  - " (cn Desc (cn " [" (cn Level (cn ", confidence=" (cn (str Score) "]")))))))

\\ --- Format suggestion list ---

(define format-suggestions
  [] -> ""
  [S | Ss] -> (cn (format-suggestion S) (cn (n->string 10) (format-suggestions Ss))))

\\ --- Format full error report as readable string ---

(define format-error
  Report ->
    (cn "[" (cn (error-code Report) (cn "] " (cn (error-message Report)
      (cn (n->string 10) (cn "Suggestions:" (cn (n->string 10)
        (format-suggestions (error-suggestions Report))))))))))

\\ --- Check text: returns [ok] or an error report ---

(define check-text
  Text Font MaxW ->
    (if (fits? Text Font MaxW)
        [ok]
        (make-layout-error Text Font (measure Text Font) MaxW)))

\\ --- Type declarations ---

(declare witness-ceiling [number --> number])
(declare make-layout-error [string --> [string --> [number --> [number --> [list A]]]]])
(declare error-code [[list A] --> string])
(declare error-message [[list A] --> string])
(declare error-suggestions [[list A] --> [list [list A]]])
(declare suggestion-description [[list A] --> string])
(declare suggestion-edit [[list A] --> [list A]])
(declare format-suggestion [[list A] --> string])
(declare format-suggestions [[list [list A]] --> string])
(declare format-error [[list A] --> string])
(declare check-text [string --> [string --> [number --> [list A]]]])
