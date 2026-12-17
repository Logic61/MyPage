# Full-score piano playback sources

These standard MIDI files were exported by Mutopia from its public-domain typesettings.
The site uses the note events, not the PDFs, and plays them with its own sampled piano.
They are not recordings of a pianist. All three are SMF type 1, PPQN 384, with a tempo/meta
track and two independently encoded musical tracks. These catalog entries are intended
to use the virtual 88-key range, not fold out-of-range notes into the manual keyboard rows.

| Catalog ID and file | Scope and source | Playback validation |
| --- | --- | --- |
| `bach-bwv846.mid` | J. S. Bach, WTC I, Prelude in C major BWV 846: all 35 measures, no fugue. [Mutopia piece 5](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=5), Tobias Erbsland, Public Domain. Its PDF is byte-identical to the site's existing public BWV 846 score. | 549 notes, 140.000 s, MIDI 36–81, 5 simultaneous attacks and peak held polyphony of 5. All 549 pitch onsets match the site's practice score in sequence. This edition's MIDI strikes the five final chord notes together. |
| `beethoven-fur-elise.mid` | Ludwig van Beethoven, Für Elise, WoO 59: full solo piano score. [Mutopia piece 931](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931), Stelios Samelis, based on the Breitkopf & Härtel 1888 edition, Public Domain. Different edition from the site's short Nohl 1867 right-hand practice excerpt. | 905 notes, 130.417 s, MIDI 33–100, 6 simultaneous attacks and peak held polyphony of 6. |
| `joplin-entertainer.mid` | Scott Joplin, The Entertainer: full original ragtime two-step for piano, including written repeats. [Mutopia piece 263](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=263), Chris Sawer, based on the John Stark & Son 1902 first edition, Public Domain. | 2621 notes, 252.917 s, MIDI 29–90, 6 simultaneous attacks and peak held polyphony of 7. |
