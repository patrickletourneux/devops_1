
# Scenario: High Load Average

`uptime` # display how long a host has been running,
    the number of logged-in users, and the system load. It reports the load in
    1-minute, 5-minute, and 15-minute averages

`top` # displays information about a system and the processes
running on that host. It provides details like CPU percentage, load average,
memory, and process information. Execute the top command to launch an
interactive real-time dashboard 

# Scenario: High Memory Usage

`free -hm` # provides a quick sanity check on system memory by
displaying used and available memory at the time it is run. Pass the -h and
-m flags to instruct the free command to show all output fields in humanreadable
(-h) format using the mebibyte unit (-m) of measure. In human-readable
format

`vmstat 1 5 ` # provides useful information about processes, memory,
IO, disks, and CPU activity. It can report this data over a period of time,
which is an upgrade over the free command and makes trends much easier
to spot. You’ll pass two parameters to the vmstat command: delay, which
specifies the time delay between each of the polling counts, and count,
which specifies the number of times vmstat will fetch data until it quits.

`ps`
`ps -efly --sort=-rss | head` # If memory usage is high on the host, you’ll want to check all the running
processes to find where the memory is being used. The ps command provides
a snapshot of the current processes on a host. You’ll use some flags
to narrow down the results and show only the top-10 hosts sorted by most
memory.

# Scenario: High iowait
TO CONTINU
