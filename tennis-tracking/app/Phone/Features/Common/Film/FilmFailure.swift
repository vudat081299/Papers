/// Why a part of a film could not be written.
enum FilmFailure: Error { case cannotStart, noFrames, tooManyParts }
