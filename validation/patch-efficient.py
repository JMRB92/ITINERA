from pathlib import Path
import sys
p=Path(sys.argv[1] if len(sys.argv)>1 else 'security-source/firestore.rules')
s=p.read_text()
start=s.index('  function validDayEdge(')
end=s.index('  function validTrip(',start)
s=s[:start]+'''  function validDayEdge(d,t) {
   let n = d.activities.size();
   return d is map && d.keys().hasOnly(['date','activities']) && d.date is string && d.date.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$') && d.date >= t.start && d.date <= t.end && d.activities is list && n <= 40 && (n == 0 || (validActivity(d.activities[0]) && (n == 1 || validActivity(d.activities[n-1]))));
  }
  function validItineraryEdges(t) {
   let n = t.itinerary.size();
   return t.itinerary is list && n <= 60 && (n == 0 || (validDayEdge(t.itinerary[0],t) && (n == 1 || validDayEdge(t.itinerary[n-1],t))));
  }
'''+s[end:]
start=s.index('  function allowedTripUpdate(')
end=s.index('  function auditPath',start)
s=s[:start]+'''  function validContentUpdate(t,changed) {
   return (!changed.hasAny(['title']) || (t.title is string && t.title.size() > 0 && t.title.size() <= 200)) &&
    (!changed.hasAny(['start','end']) || (t.start is string && t.end is string && t.start.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$') && t.end.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$') && t.start <= t.end)) &&
    (!changed.hasAny(['destinations']) || (t.destinations is list && t.destinations.size() <= 60)) &&
    (!changed.hasAny(['modules']) || (t.modules is list && t.modules.size() <= 30)) &&
    (!changed.hasAny(['design']) || !('design' in t) || validDesign(t.design)) &&
    (!changed.hasAny(['itinerary','start','end']) || !('itinerary' in t) || validItineraryEdges(t));
  }
  function allowedTripUpdate(old,t) {
   let changed = t.diff(old).affectedKeys();
   return (changed.hasOnly(['status','revision']) && changed.hasAny(['status']) && owner(old) && ((old.status == 'draft' && t.status == 'archived') || (old.status == 'archived' && t.status == 'draft'))) ||
    (old.status == 'draft' && ((changed.hasOnly(['title','type','start','end','destinations','modules','design','itinerary','revision']) && (admin() || owner(old) || editor(old)) && validContentUpdate(t,changed)) ||
     (changed.hasOnly(['members','memberChange','revision']) && owner(old) && t.members is map && t.members.size() <= 20 && validMemberChange(t,old)) ||
     (changed.hasOnly(['ownerId','members','memberChange','revision']) && owner(old) && t.members is map && t.members.size() <= 20 && validTransfer(t,old))));
  }
'''+s[end:]
s=s.replace('nextRevision() && validTrip(request.resource.data,id) && allowedTripUpdate', "nextRevision() && request.resource.data.keys().hasAll(['id','centerId','ownerId','title','type','start','end','destinations','modules','status','members']) && allowedTripUpdate")
p.write_text(s)
