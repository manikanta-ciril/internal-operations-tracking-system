import {useId,useRef,useState} from 'react';
import {Check,FileImage,FileText,LoaderCircle,Paperclip,UploadCloud,X} from 'lucide-react';
import {Button} from '../../shared/work-ui/button';
import './agreement-document-upload.css';

const MAX_BYTES=2*1024*1024;
const sizeLabel=bytes=>bytes>=1024*1024?`${(bytes/1024/1024).toFixed(1)} MB`:`${Math.max(1,Math.ceil(bytes/1024))} KB`;

export default function AgreementDocumentUpload({required=false,disabled=false,accept=".pdf,.png,.jpg,.jpeg",maxBytes=MAX_BYTES,formatLabel="PDF, PNG or JPEG"}){
  const id=useId(),input=useRef(null),browse=useRef(null),depth=useRef(0);
  const [file,setFile]=useState(null),[error,setError]=useState(''),[dragging,setDragging]=useState(false);
  function syncInput(value){
    const transfer=new DataTransfer();
    if(value)transfer.items.add(value);
    input.current.files=transfer.files;
  }
  function select(files){
    if(disabled)return;
    const next=files[0];
    const problem=files.length>1?'Add one document at a time.':!next?'':!accept.split(',').includes('.'+next.name.split('.').at(-1).toLowerCase())?`Choose a ${formatLabel} file.`:!next.size?'This file is empty. Choose another document.':next.size>maxBytes?`This file is too large. Choose a document of ${sizeLabel(maxBytes)} or smaller.`:'';
    if(problem){syncInput(file);setError(problem);return;}
    if(!next)return;
    syncInput(next);setFile(next);setError('');
  }
  function drop(event){
    event.preventDefault();depth.current=0;setDragging(false);
    if(!disabled)select(Array.from(event.dataTransfer.files));
  }
  function remove(){syncInput(null);setFile(null);setError('');browse.current?.focus();}
  const FileIcon=file&&/\.(png|jpe?g)$/i.test(file.name)?FileImage:FileText;
  return <div className="crm-form-wide agreement-attachment" role="group" aria-label="Document attachment" aria-busy={disabled&&!!file}>
    <div className="agreement-attachment-label"><span id={`${id}-label`}>Document</span><span>{required?'Required':'Optional initial draft'}</span></div>
    <input ref={input} className="agreement-attachment-input" type="file" name="document" aria-label="Document" aria-describedby={`${id}-help${error?` ${id}-error`:''}`} aria-invalid={!!error} accept={accept} required={required} disabled={disabled} onChange={event=>select(Array.from(event.target.files))} onInvalid={event=>{event.preventDefault();setError('Choose a document before saving.');browse.current?.focus();}}/>
    <div className={`agreement-dropzone${dragging?' is-dragging':''}${file?' has-file':''}${disabled?' is-disabled':''}`} onDragEnter={event=>{if(disabled||!Array.from(event.dataTransfer.types).includes('Files'))return;event.preventDefault();depth.current++;setDragging(true);}} onDragOver={event=>{if(!disabled){event.preventDefault();event.dataTransfer.dropEffect='copy';}}} onDragLeave={event=>{event.preventDefault();depth.current=Math.max(0,depth.current-1);if(!depth.current)setDragging(false);}} onDrop={drop}>
      {file?<>
        <div className="agreement-file-preview"><span className="agreement-file-icon"><FileIcon size={24} strokeWidth={1.5}/><small>{file.name.split('.').at(-1).toUpperCase()}</small></span><div className="agreement-file-information"><strong title={file.name}>{file.name}</strong><span>{sizeLabel(file.size)} <span aria-hidden="true">·</span> {disabled?'Uploading document…':'Ready to attach'}</span></div><Button type="button" variant="ghost" disabled={disabled} aria-label="Remove document" onClick={remove}><X size={17}/></Button></div>
        <div className="agreement-attachment-footer"><span>{disabled?<LoaderCircle className="agreement-upload-spinner" size={14}/>:<Check size={14}/>} {disabled?'Please keep this window open':'Attached when you save this update'}</span><button ref={browse} type="button" disabled={disabled} onClick={()=>input.current.click()}>Replace file</button></div>
        {dragging&&<span className="agreement-drop-overlay"><UploadCloud size={25}/>Drop to replace document</span>}
      </>:<>
        <span className="agreement-drop-icon"><UploadCloud size={27} strokeWidth={1.5}/><span><Paperclip size={11}/></span></span>
        <strong>{dragging?'Drop your document here':'Drag and drop your document'}</strong>
        <span className="agreement-drop-caption">or choose a file from your device</span>
        <Button ref={browse} type="button" variant="outline" disabled={disabled} onClick={()=>input.current.click()}><Paperclip size={15}/>Browse files</Button>
      </>}
    </div>
    <small id={`${id}-help`} className="agreement-attachment-help">PDF, PNG or JPEG · Up to 2 MB per file · Each upload is retained</small>
    {error&&<p id={`${id}-error`} className="agreement-attachment-error" role="alert">{error}</p>}
  </div>;
}
