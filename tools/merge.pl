# usage: perl tools/merge.pl KIND OUT.js part1.json part2.json ...   (turns curator output into levels/KIND.js)
use JSON::PP; my ($kind, $out, @parts) = @ARGV; my @all;
for my $f (@parts) { open F,'<',$f or die "$f: $!"; local $/; my $j = decode_json(<F>); push @all, @$j; }
my $err = 0; my %drop; for my $s (@all) { if ($s->{err}) { print "ERR $s->{err}\n"; $err++; next }
  for my $x ($s->{acts} ? @{$s->{acts}} : $s) { $drop{$_}++ for @{$x->{level}{meta}{dropped}||[]}; delete $x->{level}{meta}{dropped}; printf "%-9s %-46s %-7s ev=%4d dmg=%s\n", $x->{kind}, substr($x->{title},0,46), $x->{goal}{type}, scalar(@{$x->{level}{ev}}), join('/',@{$x->{level}{meta}{dmg}}); } }
print "dropped: ", join(', ', map {"$_ x$drop{$_}"} sort keys %drop), "\n", "specs=", scalar(@all), " errors=$err\n"; exit 1 if $err;
my $name = { daily => 'DAILY_SPECS', weekly => 'WEEKLY_SPECS', gauntlet => 'GAUNTLET_SPECS' }->{$kind};
open O,'>',$out; print O "// Master levels, generated once with tools/curator.html (best of 5 candidates each) and then frozen. Do not edit by hand.\n// Slot 0 is the epoch (2026-12-20 UTC); after the last entry the list starts again.\nconst $name = ", JSON::PP->new->canonical->encode(\@all), ";\n"; close O;
