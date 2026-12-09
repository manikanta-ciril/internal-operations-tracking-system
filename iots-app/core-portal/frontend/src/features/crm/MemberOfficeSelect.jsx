import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {Popover} from 'radix-ui';
import {Building2, Check, ChevronDown, Search, X} from 'lucide-react';
import './member-office-select.css';

const normalise = value => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase();

/** One office picker for forms and filters. Values remain the original office IDs. */
export default function MemberOfficeSelect({
  offices = [], value, defaultValue = '', onChange, multiple = false, label = 'Member office',
  name, placeholder = 'Choose member office', required = false, disabled = false,
  loading = false, error = '', className = '', retainedName,
}) {
  const [localValue, setLocalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [portalContainer, setPortalContainer] = useState(null);
  const [query, setQuery] = useState('');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [active, setActive] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const id = useId(), trigger = useRef(null), search = useRef(null), validation = useRef(null);
  const current = value === undefined ? localValue : value;
  const selected = new Set((multiple ? Array.isArray(current) ? current : [] : current ? [current] : []).map(String));
  const options = useMemo(() => {
    const unique = new Map();
    for (const office of offices) if (office.id != null && !unique.has(String(office.id))) unique.set(String(office.id), {...office, id: String(office.id)});
    return [...unique.values()].sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, {sensitivity: 'base'}));
  }, [offices]);
  const chosen = [...selected].map(key => options.find(item => item.id === key) || {id: key, name: retainedName || 'Previously selected office'});
  const matches = options.filter(office => (!selectedOnly || selected.has(office.id)) &&
    [office.name, office.location, office.zone].some(text => normalise(text).includes(normalise(query))));
  const message = error || (invalid ? `Choose ${multiple ? 'at least one member office' : 'a member office'} to continue.` : '');
  useEffect(() => {
    validation.current?.setCustomValidity(required && !selected.size ? `Choose ${multiple ? 'at least one member office' : 'a member office'} to continue.` : '');
  }, [required, current, selected.size]);
  useEffect(() => { setActive(0); }, [query, selectedOnly]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({block: 'nearest'});
  }, [open, active, id]);
  function change(next) { setLocalValue(next); setInvalid(false); onChange?.(next); }
  function setPickerOpen(next) {
    if (next) setPortalContainer(trigger.current?.closest('dialog') || trigger.current?.closest('.employee-workspace') || document.body);
    setOpen(next);
  }
  function choose(key) {
    if (multiple) { const next = new Set(selected); next.has(key) ? next.delete(key) : next.add(key); change([...next]); }
    else { change(key); setPickerOpen(false); }
  }
  function keyboard(event) {
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      setActive(index => event.key === 'Home' ? 0 : event.key === 'End' ? Math.max(0, matches.length - 1) :
        Math.max(0, Math.min(matches.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Enter') { event.preventDefault(); if (matches[active]) choose(matches[active].id); }
  }
  return <div className={`member-office-select ${className}`} data-disabled={disabled || loading || undefined}>
    <label className="member-office-label" id={`${id}-label`} htmlFor={`${id}-trigger`}>{label}{required && <span> (required)</span>}</label>
    <Popover.Root open={open} onOpenChange={next => {setPickerOpen(next); if (next) {setQuery(''); setSelectedOnly(false); setActive(0);}}}>
      <Popover.Trigger asChild><button ref={trigger} id={`${id}-trigger`} type="button" className="member-office-trigger"
        disabled={disabled || loading} aria-label={label} aria-required={required || undefined}
        aria-invalid={!!message} aria-describedby={message ? `${id}-error` : undefined}>
        <Building2 size={16} strokeWidth={1.5} aria-hidden="true"/>
        <span className={selected.size ? '' : 'member-office-placeholder'}>{loading ? 'Loading offices…' : multiple && selected.size ? `${selected.size} ${selected.size === 1 ? 'office' : 'offices'} selected` : chosen[0]?.name || placeholder}</span>
        <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true"/>
      </button></Popover.Trigger>
      <Popover.Portal container={portalContainer || undefined}><Popover.Content className="member-office-popover" sideOffset={6} align="start" collisionPadding={12}
        aria-label={`Choose ${label.toLowerCase()}`} onOpenAutoFocus={event => {event.preventDefault(); search.current?.focus();}}>
        <div className="member-office-search"><Search size={16} strokeWidth={1.5} aria-hidden="true"/>
          <input ref={search} role="combobox" aria-label={`Search ${label.toLowerCase()}`} aria-autocomplete="list"
            aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={matches[active] ? `${id}-option-${active}` : undefined}
            value={query} onChange={event => setQuery(event.target.value)} onKeyDown={keyboard} placeholder="Search name, city or zone"/>
          {query && <button type="button" aria-label="Clear office search" onClick={() => {setQuery(''); search.current?.focus();}}><X size={15}/></button>}
        </div>
        {multiple && <div className="member-office-views"><button type="button" aria-pressed={!selectedOnly} onClick={() => setSelectedOnly(false)}>All offices ({options.length})</button><button type="button" aria-pressed={selectedOnly} onClick={() => setSelectedOnly(true)}>Selected ({selected.size})</button></div>}
        <div className="member-office-options" id={`${id}-list`} role="listbox" aria-label={label} aria-multiselectable={multiple || undefined}>
          {matches.map((office, index) => <button type="button" role="option" id={`${id}-option-${index}`} key={office.id}
            aria-selected={selected.has(office.id)} tabIndex={-1} data-active={active === index || undefined}
            onPointerMove={() => setActive(index)} onClick={() => choose(office.id)}>
            <span className="member-office-indicator" data-multiple={multiple || undefined}>{selected.has(office.id) && <Check size={14} strokeWidth={2} aria-hidden="true"/>}</span>
            <span className="member-office-option-copy"><strong>{office.name}</strong>{(office.location || office.zone) && <small>{[office.location, office.zone].filter(Boolean).join(' / ')}</small>}</span>
          </button>)}
          {!matches.length && <div className="member-office-empty"><p>{loading ? 'Loading offices…' : selectedOnly ? query ? 'No selected offices match this search.' : 'No offices selected yet.' : options.length ? 'No member offices match this search.' : 'No member offices available.'}</p>{query && <button type="button" onClick={() => setQuery('')}>Clear search</button>}</div>}
        </div>
        <footer className="member-office-footer"><span role="status">{matches.length} {matches.length === 1 ? 'office' : 'offices'}{query ? ' found' : ''}</span><div>
          {multiple && !selectedOnly && matches.length > 0 && <button type="button" onClick={() => change([...new Set([...selected, ...matches.map(item => item.id)])])}>Select {query ? 'results' : 'all'}</button>}
          {selected.size > 0 && (multiple || !required) && <button type="button" onClick={() => change(multiple ? [] : '')}>Clear selection</button>}
          {multiple && <button type="button" onClick={() => setOpen(false)}>Done</button>}
        </div></footer>
      </Popover.Content></Popover.Portal>
    </Popover.Root>
    {multiple && chosen.length > 0 && <div className="member-office-chips" aria-label={`${label} selected offices`}>
      {chosen.slice(0, 2).map(office => <span key={office.id} title={office.name}><span>{office.name}</span>{!disabled && <button type="button" aria-label={`Remove ${office.name}`} onClick={() => change([...selected].filter(key => key !== office.id))}><X size={13}/></button>}</span>)}
      {chosen.length > 2 && <button type="button" disabled={disabled} onClick={() => {setPickerOpen(true); setSelectedOnly(true); setQuery('');}}>View {chosen.length - 2} more</button>}
    </div>}
    {name && (multiple ? [...selected].map(key => <input key={key} type="hidden" name={name} value={key}/>) : <input type="hidden" name={name} value={current || ''}/>)}
    {required && !disabled && <input ref={validation} className="member-office-validation" tabIndex={-1} aria-hidden="true" value={selected.size ? 'selected' : ''} onChange={() => {}} required onInvalid={event => {event.preventDefault(); setInvalid(true); trigger.current?.focus();}}/>}
    {message && <p className="member-office-error" id={`${id}-error`} role="alert">{message}</p>}
  </div>;
}
