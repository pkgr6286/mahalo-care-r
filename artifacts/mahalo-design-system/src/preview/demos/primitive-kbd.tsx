import * as React from "react";import {useState} from "react";
import * as C from "../../components/ui/primitive-kbd";
import {Button as PB} from "../../components/ui/primitive-button";
import {Btn} from "../../components/ui/buttons";import {inputCls} from "../../components/ui/form-fields";
import {Plus,Info,Layers,Inbox} from "lucide-react";import {Section,Frame} from "../foundations";

export default function Demo(){const [value,setValue]=useState("one"),[checked,setChecked]=useState(false),[number,setNumber]=useState(35),[query,setQuery]=useState(""),[open,setOpen]=useState(false),[page,setPage]=useState(1),[notice,setNotice]=useState("Local demonstration; no backend connected"),[date,setDate]=useState<Date|undefined>(new Date(2026,0,15));return <div data-story="primitive-kbd"><p className="mb-5 text-xs leading-6 text-muted-foreground">Source-shipped auxiliary primitive; no direct product consumer recorded. Do not mistake its default variants for the product's primary visual authority.</p><Section title="kbd"><Frame><C.KbdGroup><C.Kbd>Ctrl</C.Kbd><span className="text-xs">+</span><C.Kbd>K</C.Kbd></C.KbdGroup><p className="mt-5 text-sm text-muted-foreground">Keyboard-hint presentation only. No global shortcut is registered by these elements.</p></Frame></Section><p role="status" className="mt-6 text-xs text-muted-foreground">{notice}</p></div>}
