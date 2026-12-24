// Стек команд: каждая операция это {label, do(), undo()}. transaction() склеивает несколько в один шаг.
export class CommandStack{
  constructor(onChange=()=>{},limit=200){this.done=[];this.undone=[];this.open=null;this.onChange=onChange;this.limit=limit;this.rev=0;this.seq=0}
  run(cmd){cmd.do();if(this.open)this.open.push(cmd);else this.#push(cmd);return cmd}
  transaction(label,fn){
    if(this.open)return fn();
    const list=this.open=[];
    try{fn()}catch(e){for(const c of [...list].reverse())c.undo();throw e}finally{this.open=null}
    if(list.length)this.#push({label,do:()=>list.forEach(c=>c.do()),undo:()=>[...list].reverse().forEach(c=>c.undo())});
  }
  #push(c){c.rev=++this.seq;this.done.push(c);if(this.done.length>this.limit)this.done.shift();this.undone.length=0;this.#changed("do",c)}
  undo(){const c=this.done.pop();if(!c)return null;c.undo();this.undone.push(c);this.#changed("undo",c);return c}
  redo(){const c=this.undone.pop();if(!c)return null;c.do();this.done.push(c);this.#changed("redo",c);return c}
  clear(){this.done=[];this.undone=[];this.#changed("clear")}
  /** номер состояния: по нему видно, отличается ли модель от сохранённой */
  get state(){return this.done.at(-1)?.rev??0}
  get canUndo(){return this.done.length>0}
  get canRedo(){return this.undone.length>0}
  #changed(kind,c){this.onChange(kind,c)}
}
