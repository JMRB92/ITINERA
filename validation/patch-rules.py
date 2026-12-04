from pathlib import Path
p=Path('security-source/firestore.rules')
s=p.read_text()
start=s.index('   allow update: if (admin() || owner(resource.data) || editor(resource.data))')
end=s.index('   allow delete:',start)
s=s[:start]+'''   allow update: if nextRevision() && validTrip(request.resource.data,id) && allowedTripUpdate(resource.data,request.resource.data);
'''+s[end:]
i=s.index('  function auditPath')
s=s[:i]+'''  function allowedTripUpdate(old,t) {
   let changed = t.diff(old).affectedKeys();
   return (changed.hasOnly(['status','revision']) && changed.hasAny(['status']) && owner(old) && ((old.status == 'draft' && t.status == 'archived') || (old.status == 'archived' && t.status == 'draft'))) ||
    (old.status == 'draft' && ((changed.hasOnly(['title','type','start','end','destinations','modules','design','itinerary','revision']) && (admin() || owner(old) || editor(old))) ||
     (changed.hasOnly(['members','memberChange','revision']) && owner(old) && validMemberChange(t,old)) ||
     (changed.hasOnly(['ownerId','members','memberChange','revision']) && owner(old) && validTransfer(t,old))));
  }
'''+s[i:]
s=s.replace("return p.role == 'teacher' && p.active", "return p.uid == uid && p.role == 'teacher' && p.active")
p.write_text(s)
